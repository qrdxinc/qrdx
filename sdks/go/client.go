package qrdx

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"math/rand/v2"
	"net/http"
	"net/url"
	"os"
	"runtime"
	"strconv"
	"strings"
	"time"
)

// Version is this module's version, sent in the User-Agent header.
const Version = "0.0.2"

// DefaultBaseURL is the QRdx API.
const DefaultBaseURL = "https://api.qrdx.dev/v1"

const (
	defaultMaxRetries   = 2
	defaultMaxRetryWait = 60 * time.Second
	// AI art can take more than a minute, so the default client's limit for
	// one attempt is above that.
	defaultTimeout = 2 * time.Minute
)

// Client is a QRdx API client. Create one with [NewClient]; it is safe for
// concurrent use.
type Client struct {
	apiKey       string
	baseURL      string
	httpClient   *http.Client
	maxRetries   int
	maxRetryWait time.Duration
	userAgent    string

	// Tests replace these.
	sleep  func(ctx context.Context, d time.Duration) error
	now    func() time.Time
	jitter func() float64

	// Codes are dynamic QR codes, and their scans.
	Codes *CodesService
	// Aliases are a code's old links on its custom domain.
	Aliases *AliasesService
	// Conversions reports sales and sign-ups that came from a scan.
	Conversions *ConversionsService
	// Hooks are REST hook subscriptions to QRdx's events.
	Hooks *HooksService
	// Actions are Zapier and Make actions.
	Actions *ActionsService
	// Themes are the workspace's saved themes.
	Themes *ThemesService
	// Barcodes are barcode images and saved barcodes.
	Barcodes *BarcodesService
	// Community is the public library of frames, themes and templates.
	Community *CommunityService
	// Art paints QR codes into AI artwork.
	Art *ArtService
}

// An Option configures a [Client].
type Option func(*Client)

// WithAPIKey sets the API key (qrdx_…) or OAuth access token. Without it the
// client reads QRDX_API_KEY.
func WithAPIKey(key string) Option {
	return func(c *Client) { c.apiKey = key }
}

// WithBaseURL points the client at another deployment, such as a
// self-hosted copy (https://qrdx.example.com/api/v1). Without it the client
// reads QRDX_BASE_URL, then uses [DefaultBaseURL].
func WithBaseURL(baseURL string) Option {
	return func(c *Client) { c.baseURL = baseURL }
}

// WithHTTPClient sets the HTTP client requests go through. The default one
// gives each attempt two minutes.
func WithHTTPClient(httpClient *http.Client) Option {
	return func(c *Client) { c.httpClient = httpClient }
}

// WithMaxRetries sets how many times a failed request is retried (2 by
// default; 0 turns retries off).
func WithMaxRetries(n int) Option {
	return func(c *Client) { c.maxRetries = max(n, 0) }
}

// WithMaxRetryWait sets the longest Retry-After the client waits out (60
// seconds by default). A 429 asking for longer, such as the daily quota,
// returns its error at once.
func WithMaxRetryWait(d time.Duration) Option {
	return func(c *Client) { c.maxRetryWait = d }
}

// WithUserAgent puts your application's name in front of the client's own
// User-Agent ("myapp/1.2 qrdx-go/0.0.2 go1.26.2").
func WithUserAgent(userAgent string) Option {
	return func(c *Client) { c.userAgent = userAgent + " " + c.userAgent }
}

// NewClient returns a client for the QRdx API.
func NewClient(opts ...Option) *Client {
	c := &Client{
		apiKey:       os.Getenv("QRDX_API_KEY"),
		baseURL:      os.Getenv("QRDX_BASE_URL"),
		maxRetries:   defaultMaxRetries,
		maxRetryWait: defaultMaxRetryWait,
		userAgent:    "qrdx-go/" + Version + " " + runtime.Version(),
		sleep:        sleepContext,
		now:          time.Now,
		jitter:       rand.Float64,
	}
	for _, opt := range opts {
		opt(c)
	}
	if c.baseURL == "" {
		c.baseURL = DefaultBaseURL
	}
	c.baseURL = strings.TrimRight(c.baseURL, "/")
	if c.httpClient == nil {
		c.httpClient = &http.Client{Timeout: defaultTimeout}
	}
	c.Codes = &CodesService{c}
	c.Aliases = &AliasesService{c}
	c.Conversions = &ConversionsService{c}
	c.Hooks = &HooksService{c}
	c.Actions = &ActionsService{c}
	c.Themes = &ThemesService{c}
	c.Barcodes = &BarcodesService{c}
	c.Community = &CommunityService{c}
	c.Art = &ArtService{c}
	return c
}

// auth is whether a call sends the API key.
type auth int

const (
	authRequired auth = iota // fails before sending when there's no key
	authOptional             // sends the key when there is one
	authNone                 // never sends it
)

// request is one API call.
type request struct {
	method string
	path   string
	query  url.Values
	body   any // marshalled to JSON when not nil
	header http.Header
	auth   auth
	// Whether a 5xx or a dropped connection may be retried (a 429 always may)
	retrySafe bool
}

func newRequest(method, path string) *request {
	return &request{
		method:    method,
		path:      path,
		header:    http.Header{},
		retrySafe: method == http.MethodGet || method == http.MethodPatch || method == http.MethodDelete,
	}
}

// response is a successful answer.
type response struct {
	status int
	header http.Header
	body   []byte
}

// do sends req, retrying as the package doc describes, and returns the
// first answer below 400 or the error.
func (c *Client) do(ctx context.Context, req *request) (*response, error) {
	if req.auth == authRequired && c.apiKey == "" {
		return nil, ErrMissingAPIKey
	}
	var payload []byte
	if req.body != nil {
		var err error
		if payload, err = marshal(req.body); err != nil {
			return nil, fmt.Errorf("qrdx: encoding the %s %s body: %w", req.method, req.path, err)
		}
	}
	target := c.baseURL + req.path
	if len(req.query) > 0 {
		target += "?" + req.query.Encode()
	}
	for attempt := 0; ; attempt++ {
		resp, err := c.send(ctx, req, target, payload)
		var wait time.Duration
		var retry bool
		switch {
		case err != nil:
			if ctx.Err() != nil {
				return nil, &ConnectionError{Method: req.method, URL: target, Err: ctx.Err()}
			}
			wait, retry = c.retryDelay(req, attempt, nil)
			if !retry {
				return nil, &ConnectionError{Method: req.method, URL: target, Err: err}
			}
		case resp.status < 400:
			return resp, nil
		default:
			wait, retry = c.retryDelay(req, attempt, resp)
			if !retry {
				return nil, c.errorFor(resp)
			}
		}
		if err := c.sleep(ctx, wait); err != nil {
			return nil, &ConnectionError{Method: req.method, URL: target, Err: err}
		}
	}
}

func (c *Client) send(ctx context.Context, req *request, target string, payload []byte) (*response, error) {
	var body io.Reader
	if payload != nil {
		body = bytes.NewReader(payload)
	}
	httpReq, err := http.NewRequestWithContext(ctx, req.method, target, body)
	if err != nil {
		return nil, err
	}
	for key, values := range req.header {
		httpReq.Header[key] = values
	}
	httpReq.Header.Set("User-Agent", c.userAgent)
	if payload != nil {
		httpReq.Header.Set("Content-Type", "application/json")
	}
	if req.auth != authNone && c.apiKey != "" {
		httpReq.Header.Set("Authorization", "Bearer "+c.apiKey)
	}
	httpResp, err := c.httpClient.Do(httpReq)
	if err != nil {
		return nil, err
	}
	defer func() { _ = httpResp.Body.Close() }()
	data, err := io.ReadAll(httpResp.Body)
	if err != nil {
		return nil, err
	}
	return &response{status: httpResp.StatusCode, header: httpResp.Header, body: data}, nil
}

// retryDelay is how long to wait before retrying, and whether to retry.
func (c *Client) retryDelay(req *request, attempt int, resp *response) (time.Duration, bool) {
	if attempt >= c.maxRetries {
		return 0, false
	}
	backoff := time.Duration(float64(min(time.Second<<attempt, 8*time.Second)) * (1 + c.jitter()*0.25))
	if resp == nil {
		return backoff, req.retrySafe
	}
	after, ok := parseRetryAfter(resp.header.Get("Retry-After"), c.now())
	switch {
	case resp.status == http.StatusTooManyRequests:
		if !ok {
			return backoff, true
		}
		return after, after <= c.maxRetryWait
	case req.retrySafe && (resp.status == 500 || resp.status == 502 || resp.status == 503 || resp.status == 504):
		if !ok {
			return backoff, true
		}
		return min(after, c.maxRetryWait), true
	}
	return 0, false
}

// parseRetryAfter reads Retry-After as seconds or an HTTP date.
func parseRetryAfter(value string, now time.Time) (time.Duration, bool) {
	value = strings.TrimSpace(value)
	if value == "" {
		return 0, false
	}
	if seconds, err := strconv.ParseFloat(value, 64); err == nil && !math.IsNaN(seconds) {
		// Longer than any wait anyone sets (and no overflow)
		if seconds > 1e9 {
			return time.Duration(math.MaxInt64), true
		}
		return max(time.Duration(seconds*float64(time.Second)), 0), true
	}
	when, err := http.ParseTime(value)
	if err != nil {
		return 0, false
	}
	return max(when.Sub(now), 0), true
}

func sleepContext(ctx context.Context, d time.Duration) error {
	timer := time.NewTimer(d)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		return nil
	}
}

// marshal writes v as JSON without escaping <, > and &.
func marshal(v any) ([]byte, error) {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(v); err != nil {
		return nil, err
	}
	return bytes.TrimSuffix(buf.Bytes(), []byte("\n")), nil
}

// decode reads a JSON answer into v.
func decode[T any](req *request, resp *response) (T, error) {
	var v T
	if err := json.Unmarshal(resp.body, &v); err != nil {
		return v, fmt.Errorf("qrdx: reading the %s %s answer: %w", req.method, req.path, err)
	}
	return v, nil
}

// dataOf reads an answer shaped {"data": …}.
func dataOf[T any](req *request, resp *response) (T, error) {
	envelope, err := decode[struct {
		Data T `json:"data"`
	}](req, resp)
	return envelope.Data, err
}

// getData sends req and reads its {"data": …} answer.
func getData[T any](ctx context.Context, c *Client, req *request) (*T, error) {
	resp, err := c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	data, err := dataOf[T](req, resp)
	if err != nil {
		return nil, err
	}
	return &data, nil
}

// pathID escapes an id for a URL path.
func pathID(name, id string) (string, error) {
	if id == "" {
		return "", fmt.Errorf("qrdx: %s can't be empty", name)
	}
	return url.PathEscape(id), nil
}

var errNoFields = errors.New("qrdx: an update needs at least one field to change")
