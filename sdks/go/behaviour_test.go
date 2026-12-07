package qrdx

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"
)

// sleeps records the waits between retries instead of waiting.
type sleeps struct {
	mu    sync.Mutex
	waits []time.Duration
}

func (s *sleeps) install(c *Client) {
	c.sleep = func(ctx context.Context, d time.Duration) error {
		s.mu.Lock()
		s.waits = append(s.waits, d)
		s.mu.Unlock()
		return ctx.Err()
	}
}

func (s *sleeps) got() []time.Duration {
	s.mu.Lock()
	defer s.mu.Unlock()
	return slices.Clone(s.waits)
}

const errorBody = `{"code":"INTERNAL_ERROR","message":"Something went wrong","status":500}`

func TestRetries(t *testing.T) {
	ctx := context.Background()
	unavailable := reply{status: 503, body: `{"code":"UNAVAILABLE","message":"Try again","status":503}`}

	t.Run("a 5xx on a read is retried with backoff", func(t *testing.T) {
		m, c := newMock(t)
		var s sleeps
		s.install(c)
		m.queue("getCode", unavailable, reply{status: 502, body: errorBody})
		if _, err := c.Codes.Get(ctx, "c1"); err != nil {
			t.Fatal(err)
		}
		if n := len(m.received()); n != 3 {
			t.Errorf("%d requests, want 3", n)
		}
		if got := s.got(); !slices.Equal(got, []time.Duration{time.Second, 2 * time.Second}) {
			t.Errorf("waits = %v", got)
		}
	})

	t.Run("backoff grows to 8 seconds, with up to 25% jitter", func(t *testing.T) {
		_, c := newMock(t, WithMaxRetries(6))
		c.jitter = func() float64 { return 1 }
		var waits []time.Duration
		for attempt := range 6 {
			wait, ok := c.retryDelay(&request{retrySafe: true}, attempt, nil)
			if !ok {
				t.Fatalf("attempt %d not retried", attempt)
			}
			waits = append(waits, wait)
		}
		want := []time.Duration{1250 * time.Millisecond, 2500 * time.Millisecond, 5 * time.Second, 10 * time.Second, 10 * time.Second, 10 * time.Second}
		if !slices.Equal(waits, want) {
			t.Errorf("waits = %v, want %v", waits, want)
		}
	})

	t.Run("it gives up after the maximum and returns the last error", func(t *testing.T) {
		m, c := newMock(t, WithMaxRetries(1))
		m.queue("listHooks", unavailable, unavailable, unavailable)
		_, err := c.Hooks.List(ctx)
		var apiErr *APIError
		if !errors.As(err, &apiErr) || apiErr.StatusCode != 503 || apiErr.Code != "UNAVAILABLE" || !errors.Is(err, ErrServer) {
			t.Fatalf("err = %v", err)
		}
		if n := len(m.received()); n != 2 {
			t.Errorf("%d requests, want 2", n)
		}
	})

	t.Run("no retries with WithMaxRetries(0)", func(t *testing.T) {
		m, c := newMock(t, WithMaxRetries(0))
		m.queue("getProfile", unavailable)
		if _, err := c.Me(ctx); !errors.Is(err, ErrServer) {
			t.Fatalf("err = %v", err)
		}
		if n := len(m.received()); n != 1 {
			t.Errorf("%d requests, want 1", n)
		}
	})

	t.Run("a 5xx on a create without a repeat-safe key isn't retried", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("createHook", reply{status: 500, body: errorBody})
		m.queue("createBarcode", reply{status: 500, body: errorBody})
		m.queue("createConversion", reply{status: 500, body: errorBody})
		if _, err := c.Hooks.Create(ctx, "https://example.com/h", EventScanCreated); !errors.Is(err, ErrServer) {
			t.Fatalf("hook: %v", err)
		}
		if _, err := c.Barcodes.Create(ctx, BarcodeInput{Format: BarcodeEAN13, Value: "4006381333931"}); !errors.Is(err, ErrServer) {
			t.Fatalf("barcode: %v", err)
		}
		if _, err := c.Conversions.Create(ctx, ConversionParams{SID: "s1"}); !errors.Is(err, ErrServer) {
			t.Fatalf("conversion: %v", err)
		}
		if n := len(m.received()); n != 3 {
			t.Errorf("%d requests, want 3", n)
		}
	})

	t.Run("creates that are safe to repeat are retried", func(t *testing.T) {
		m, c := newMock(t)
		for _, op := range []string{"createCodes", "createConversion", "addCodeAlias", "createBarcodeImage", "createArt"} {
			m.queue(op, unavailable)
		}
		if _, err := c.Codes.Create(ctx, CodeInput{DestinationURL: "https://example.com"}, nil); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Conversions.Create(ctx, ConversionParams{SID: "s1", ID: "order-1"}); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Aliases.Add(ctx, "c1", "/r/1"); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Barcodes.RenderPost(ctx, BarcodeRenderParams{Format: BarcodeCode128, Data: "x"}); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Art.Create(ctx, ArtParams{Text: "x"}); err != nil {
			t.Fatal(err)
		}
		if n := len(m.received()); n != 10 {
			t.Errorf("%d requests, want 10", n)
		}
	})

	t.Run("a retried create sends the same Idempotency-Key", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("createCodes", unavailable, unavailable)
		if _, err := c.Codes.Create(ctx, CodeInput{DestinationURL: "https://example.com"}, nil); err != nil {
			t.Fatal(err)
		}
		requests := m.received()
		key := requests[0].header.Get("Idempotency-Key")
		for _, req := range requests {
			if req.header.Get("Idempotency-Key") != key || string(req.body) != string(requests[0].body) {
				t.Errorf("request sent %q %s, first %q %s", req.header.Get("Idempotency-Key"), req.body, key, requests[0].body)
			}
		}
		if _, err := c.Codes.Create(ctx, CodeInput{DestinationURL: "https://example.com"}, nil); err != nil {
			t.Fatal(err)
		}
		if m.last().header.Get("Idempotency-Key") == key {
			t.Error("a new call reused the key")
		}
	})

	t.Run("a 429 waits out Retry-After", func(t *testing.T) {
		m, c := newMock(t)
		var s sleeps
		s.install(c)
		m.queue("listCodes", reply{status: 429, header: map[string]string{"Retry-After": "3"}, body: `{"code":"RATE_LIMITED","message":"Slow down","status":429}`})
		if _, err := c.Codes.List(ctx, nil); err != nil {
			t.Fatal(err)
		}
		if got := s.got(); !slices.Equal(got, []time.Duration{3 * time.Second}) {
			t.Errorf("waits = %v", got)
		}
	})

	t.Run("a 429 on a create is retried too", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("createHook", reply{status: 429, body: `{"code":"RATE_LIMITED","message":"Slow down","status":429}`})
		if _, err := c.Hooks.Create(ctx, "https://example.com/h", EventScanCreated); err != nil {
			t.Fatal(err)
		}
	})

	t.Run("a Retry-After past the maximum wait returns at once", func(t *testing.T) {
		m, c := newMock(t)
		var s sleeps
		s.install(c)
		m.queue("listCodes", reply{status: 429, header: map[string]string{"Retry-After": "3600", "X-RateLimit-Limit": "1000"}, body: `{"code":"RATE_LIMITED","message":"Daily API limit reached","status":429}`})
		_, err := c.Codes.List(ctx, nil)
		var apiErr *APIError
		if !errors.As(err, &apiErr) || !errors.Is(err, ErrRateLimited) {
			t.Fatalf("err = %v", err)
		}
		if apiErr.RetryAfter != time.Hour || apiErr.Header.Get("X-RateLimit-Limit") != "1000" {
			t.Errorf("RetryAfter = %v, header = %v", apiErr.RetryAfter, apiErr.Header)
		}
		if len(s.got()) != 0 || len(m.received()) != 1 {
			t.Errorf("waited %v, sent %d", s.got(), len(m.received()))
		}
	})

	t.Run("WithMaxRetryWait raises the cap", func(t *testing.T) {
		m, c := newMock(t, WithMaxRetryWait(2*time.Hour))
		m.queue("listCodes", reply{status: 429, header: map[string]string{"Retry-After": "3600"}, body: `{}`})
		if _, err := c.Codes.List(ctx, nil); err != nil {
			t.Fatal(err)
		}
	})

	t.Run("a 5xx Retry-After is capped at the maximum wait", func(t *testing.T) {
		m, c := newMock(t)
		var s sleeps
		s.install(c)
		m.queue("getCode", reply{status: 503, header: map[string]string{"Retry-After": "600"}, body: errorBody})
		if _, err := c.Codes.Get(ctx, "c1"); err != nil {
			t.Fatal(err)
		}
		if got := s.got(); !slices.Equal(got, []time.Duration{time.Minute}) {
			t.Errorf("waits = %v", got)
		}
	})

	t.Run("an HTTP-date Retry-After", func(t *testing.T) {
		m, c := newMock(t)
		var s sleeps
		s.install(c)
		now := time.Date(2026, 12, 7, 10, 0, 0, 0, time.UTC)
		c.now = func() time.Time { return now }
		m.queue("getCode", reply{status: 429, header: map[string]string{"Retry-After": now.Add(5 * time.Second).Format(http.TimeFormat)}, body: `{}`})
		if _, err := c.Codes.Get(ctx, "c1"); err != nil {
			t.Fatal(err)
		}
		if got := s.got(); !slices.Equal(got, []time.Duration{5 * time.Second}) {
			t.Errorf("waits = %v", got)
		}
	})

	t.Run("a dropped connection is retried on a read, not on a create", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("getCode", reply{hangUp: true})
		if _, err := c.Codes.Get(ctx, "c1"); err != nil {
			t.Fatal(err)
		}
		m.queue("createHook", reply{hangUp: true})
		_, err := c.Hooks.Create(ctx, "https://example.com/h", EventScanCreated)
		var connErr *ConnectionError
		if !errors.As(err, &connErr) || connErr.Method != http.MethodPost {
			t.Fatalf("err = %v", err)
		}
		if n := len(m.received()); n != 3 {
			t.Errorf("%d requests, want 3", n)
		}
	})

	t.Run("4xx answers aren't retried", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("getCode", reply{status: 404, body: `{"code":"NOT_FOUND","message":"No such code","status":404}`})
		if _, err := c.Codes.Get(ctx, "c1"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("err = %v", err)
		}
		if n := len(m.received()); n != 1 {
			t.Errorf("%d requests, want 1", n)
		}
	})
}

func TestContext(t *testing.T) {
	t.Run("a deadline ends a request that hangs", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("getCode", reply{wait: true})
		ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
		defer cancel()
		_, err := c.Codes.Get(ctx, "c1")
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Fatalf("err = %v", err)
		}
		var connErr *ConnectionError
		if !errors.As(err, &connErr) {
			t.Fatalf("err = %T", err)
		}
		if n := len(m.received()); n != 1 {
			t.Errorf("%d requests, want 1: a cancelled call isn't retried", n)
		}
	})

	t.Run("cancelling stops the wait between retries", func(t *testing.T) {
		m, c := newMock(t)
		c.sleep = sleepContext
		m.queue("getCode", reply{status: 429, header: map[string]string{"Retry-After": "30"}, body: `{}`})
		ctx, cancel := context.WithCancel(context.Background())
		go func() {
			time.Sleep(50 * time.Millisecond)
			cancel()
		}()
		start := time.Now()
		_, err := c.Codes.Get(ctx, "c1")
		if !errors.Is(err, context.Canceled) {
			t.Fatalf("err = %v", err)
		}
		if elapsed := time.Since(start); elapsed > 5*time.Second {
			t.Errorf("returned after %v", elapsed)
		}
		if n := len(m.received()); n != 1 {
			t.Errorf("%d requests, want 1", n)
		}
	})

	t.Run("an iterator stops on a cancelled context", func(t *testing.T) {
		m, c := newMock(t)
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		for _, err := range c.Codes.All(ctx, nil) {
			if !errors.Is(err, context.Canceled) {
				t.Fatalf("err = %v", err)
			}
		}
		if n := len(m.received()); n != 0 {
			t.Errorf("%d requests, want 0", n)
		}
	})
}

func TestErrors(t *testing.T) {
	ctx := context.Background()
	spec := loadSpec(t)
	sentinels := map[int]error{
		400: ErrBadRequest, 401: ErrUnauthorized, 402: ErrPaymentRequired, 403: ErrForbidden,
		404: ErrNotFound, 409: ErrConflict, 413: ErrPayloadTooLarge, 415: ErrUnsupportedMediaType,
		422: ErrUnprocessable, 429: ErrRateLimited, 500: ErrServer, 502: ErrServer, 503: ErrServer, 504: ErrServer,
	}
	// Every documented error example of POST /codes and POST /art becomes an
	// APIError with its code and message.
	for _, opID := range []string{"createCodes", "createArt"} {
		op := spec.op(opID)
		for status, response := range op.responses {
			if status < 400 {
				continue
			}
			media := response["content"].(map[string]any)["application/json"].(map[string]any)
			for name, example := range asMap(media["examples"]) {
				value := example.(map[string]any)["value"].(map[string]any)
				body, _ := json.Marshal(value)
				t.Run(fmt.Sprintf("%s %d %s", opID, status, name), func(t *testing.T) {
					m, c := newMock(t, WithMaxRetries(0))
					m.queue(opID, reply{status: status, body: string(body)})
					var err error
					if opID == "createCodes" {
						_, err = c.Codes.Create(ctx, CodeInput{DestinationURL: "https://example.com"}, nil)
					} else {
						_, err = c.Art.Create(ctx, ArtParams{Text: "x"})
					}
					var apiErr *APIError
					if !errors.As(err, &apiErr) {
						t.Fatalf("err = %v", err)
					}
					if apiErr.StatusCode != status || apiErr.Code != value["code"] || apiErr.Message != value["message"] || string(apiErr.Body) != string(body) {
						t.Errorf("err = %+v", apiErr)
					}
					if !errors.Is(err, sentinels[status]) {
						t.Errorf("%v doesn't match %v", err, sentinels[status])
					}
					for other, sentinel := range sentinels {
						if sentinel != sentinels[status] && errors.Is(err, sentinel) {
							t.Errorf("%v matches %d's %v", err, other, sentinel)
						}
					}
				})
			}
		}
	}

	t.Run("validation details are in Data", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("createCodes", reply{status: 400, body: `{"code":"VALIDATION_ERROR","message":"Check the fields","status":400,"data":{"details":[{"path":"destinationUrl"}]},"docs":"https://qrdx.dev/docs/developers/errors#validation_error"}`})
		_, err := c.Codes.Create(ctx, CodeInput{DestinationURL: "https://example.com"}, nil)
		var apiErr *APIError
		if !errors.As(err, &apiErr) || !strings.Contains(string(apiErr.Data), "destinationUrl") || apiErr.Docs == "" {
			t.Fatalf("err = %+v", apiErr)
		}
		if got := apiErr.Error(); got != "qrdx: 400 VALIDATION_ERROR: Check the fields" {
			t.Errorf("Error() = %q", got)
		}
	})

	t.Run("an OAuth-shaped error", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("getProfile", reply{status: 401, body: `{"error":"invalid_token","error_description":"The token expired"}`})
		_, err := c.Me(ctx)
		var apiErr *APIError
		if !errors.As(err, &apiErr) || apiErr.Code != "invalid_token" || apiErr.Message != "The token expired" || !errors.Is(err, ErrUnauthorized) {
			t.Fatalf("err = %+v", apiErr)
		}
	})

	t.Run("an answer that isn't JSON", func(t *testing.T) {
		m, c := newMock(t, WithMaxRetries(0))
		m.queue("getProfile", reply{status: 502, header: map[string]string{"Content-Type": "text/html"}, body: "<html>Bad gateway</html>"})
		_, err := c.Me(ctx)
		var apiErr *APIError
		if !errors.As(err, &apiErr) || apiErr.Code != "UNKNOWN" || apiErr.Message != "Bad Gateway" || string(apiErr.Body) != "<html>Bad gateway</html>" {
			t.Fatalf("err = %+v", apiErr)
		}
	})

	t.Run("a success answer that isn't JSON", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("getProfile", reply{status: 200, body: "not json"})
		if _, err := c.Me(ctx); err == nil || !strings.Contains(err.Error(), "reading the GET /me answer") {
			t.Fatalf("err = %v", err)
		}
	})

	t.Run("mistakes caught before sending", func(t *testing.T) {
		m, c := newMock(t)
		for name, err := range map[string]error{
			"empty id":             func() error { _, err := c.Codes.Get(ctx, ""); return err }(),
			"empty update":         func() error { _, err := c.Codes.Update(ctx, "c1", CodeUpdate{}); return err }(),
			"empty barcode update": func() error { _, err := c.Barcodes.Update(ctx, "b1", BarcodeUpdate{}); return err }(),
			"no codes":             func() error { _, err := c.Codes.CreateMany(ctx, nil, nil); return err }(),
			"no events":            func() error { _, err := c.Hooks.Create(ctx, "https://example.com/h"); return err }(),
			"no sample event":      func() error { _, err := c.Hooks.Samples(ctx, ""); return err }(),
			"no sid or code":       func() error { _, err := c.Conversions.Create(ctx, ConversionParams{Name: "x"}); return err }(),
			"no art text":          func() error { _, err := c.Art.Create(ctx, ArtParams{Prompt: "x"}); return err }(),
			"no barcode format":    func() error { _, err := c.Barcodes.Render(ctx, BarcodeRenderParams{Data: "x"}); return err }(),
			"no render data":       func() error { _, err := c.Render(ctx, "", nil); return err }(),
			"empty alias id":       func() error { _, err := c.Aliases.Delete(ctx, "c1", ""); return err }(),
		} {
			if err == nil {
				t.Errorf("%s: no error", name)
			}
		}
		if _, err := c.Codes.Update(ctx, "c1", CodeUpdate{}); !errors.Is(err, errNoFields) {
			t.Errorf("empty update: %v", err)
		}
		if n := len(m.received()); n != 0 {
			t.Errorf("%d requests sent", n)
		}
	})
}

func TestKeys(t *testing.T) {
	ctx := context.Background()

	t.Run("a call that needs a key fails before sending without one", func(t *testing.T) {
		m, c := newMock(t, WithAPIKey(""))
		calls := map[string]func() error{
			"Codes.List": func() error { _, err := c.Codes.List(ctx, nil); return err },
			"Codes.Create": func() error {
				_, err := c.Codes.Create(ctx, CodeInput{DestinationURL: "https://example.com"}, nil)
				return err
			},
			"Me":           func() error { _, err := c.Me(ctx); return err },
			"Hooks.Delete": func() error { return c.Hooks.Delete(ctx, "h1") },
			"Art.Create":   func() error { _, err := c.Art.Create(ctx, ArtParams{Text: "x"}); return err },
			"Barcodes.Image": func() error {
				_, err := c.Barcodes.Image(ctx, "b1", nil)
				return err
			},
			"Render with a logo file": func() error {
				_, err := c.Render(ctx, "x", &RenderParams{LogoFileID: "abcdefghijklmnopqrstuvwx"})
				return err
			},
		}
		for name, call := range calls {
			if err := call(); !errors.Is(err, ErrMissingAPIKey) {
				t.Errorf("%s: %v", name, err)
			}
		}
		if n := len(m.received()); n != 0 {
			t.Errorf("%d requests sent", n)
		}
	})

	t.Run("keyless calls never send the key", func(t *testing.T) {
		m, c := newMock(t)
		if _, err := c.Render(ctx, "x", nil); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Barcodes.Render(ctx, BarcodeRenderParams{Format: BarcodeCode128, Data: "x"}); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Barcodes.RenderPost(ctx, BarcodeRenderParams{Format: BarcodeCode128, Data: "x"}); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Community.List(ctx, nil); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Community.Get(ctx, "frame:wifi-card"); err != nil {
			t.Fatal(err)
		}
		for _, req := range m.received() {
			if req.header.Get("Authorization") != "" {
				t.Errorf("%s sent the key", req.op)
			}
		}
	})

	t.Run("keyless calls work without a key", func(t *testing.T) {
		_, c := newMock(t, WithAPIKey(""))
		if _, err := c.Render(ctx, "x", nil); err != nil {
			t.Fatal(err)
		}
		if _, err := c.Community.List(ctx, nil); err != nil {
			t.Fatal(err)
		}
	})

	t.Run("Render sends the key for a logo file", func(t *testing.T) {
		m, c := newMock(t)
		if _, err := c.Render(ctx, "x", &RenderParams{LogoFileID: "abcdefghijklmnopqrstuvwx"}); err != nil {
			t.Fatal(err)
		}
		if got := m.last().header.Get("Authorization"); got != "Bearer qrdx_test_key" {
			t.Errorf("Authorization = %q", got)
		}
	})

	t.Run("conversions send a key when there is one", func(t *testing.T) {
		m, c := newMock(t)
		if _, err := c.Conversions.Create(ctx, ConversionParams{SID: "s1"}); err != nil {
			t.Fatal(err)
		}
		if m.last().header.Get("Authorization") != "Bearer qrdx_test_key" {
			t.Error("no key sent")
		}
		m2, c2 := newMock(t, WithAPIKey(""))
		if _, err := c2.Conversions.Create(ctx, ConversionParams{SID: "s1"}); err != nil {
			t.Fatal(err)
		}
		if m2.last().header.Get("Authorization") != "" {
			t.Error("a key was sent")
		}
	})

	t.Run("the key and base URL come from the environment", func(t *testing.T) {
		m, _ := newMock(t)
		t.Setenv("QRDX_API_KEY", "qrdx_from_env")
		t.Setenv("QRDX_BASE_URL", m.server.URL+"/v1")
		c := NewClient()
		if _, err := c.Me(ctx); err != nil {
			t.Fatal(err)
		}
		if got := m.last().header.Get("Authorization"); got != "Bearer qrdx_from_env" {
			t.Errorf("Authorization = %q", got)
		}
		if got := NewClient(WithAPIKey("qrdx_option")).apiKey; got != "qrdx_option" {
			t.Errorf("the option lost to the environment: %q", got)
		}
	})

	t.Run("the default base URL", func(t *testing.T) {
		t.Setenv("QRDX_BASE_URL", "")
		if got := NewClient().baseURL; got != DefaultBaseURL {
			t.Errorf("baseURL = %q", got)
		}
	})
}

func TestUserAgent(t *testing.T) {
	m, c := newMock(t)
	if _, err := c.Me(context.Background()); err != nil {
		t.Fatal(err)
	}
	ua := m.last().header.Get("User-Agent")
	if !strings.HasPrefix(ua, "qrdx-go/"+Version+" go1.") {
		t.Errorf("User-Agent = %q", ua)
	}
	m, c = newMock(t, WithUserAgent("menu-printer/2.1"))
	if _, err := c.Me(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := m.last().header.Get("User-Agent"); got != "menu-printer/2.1 "+ua {
		t.Errorf("User-Agent = %q", got)
	}
}

func TestWithHTTPClient(t *testing.T) {
	var used bool
	m, _ := newMock(t)
	client := &http.Client{Transport: roundTripper(func(r *http.Request) (*http.Response, error) {
		used = true
		return http.DefaultTransport.RoundTrip(r)
	})}
	c := NewClient(WithAPIKey("k"), WithBaseURL(m.server.URL+"/v1"), WithHTTPClient(client))
	if _, err := c.Me(context.Background()); err != nil || !used {
		t.Fatalf("err = %v, used = %v", err, used)
	}
}

type roundTripper func(*http.Request) (*http.Response, error)

func (f roundTripper) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestRender(t *testing.T) {
	ctx := context.Background()
	styleOf := func(t *testing.T, req recorded) map[string]any {
		t.Helper()
		var style map[string]any
		if text := req.query.Get("style"); text != "" {
			if err := json.Unmarshal([]byte(text), &style); err != nil {
				t.Fatal(err)
			}
		}
		return style
	}

	t.Run("fills in the engine's defaults", func(t *testing.T) {
		m, c := newMock(t)
		if _, err := c.Render(ctx, "x", &RenderParams{Style: &Style{BodyPattern: "rounded", Margin: Ptr(2.0)}}); err != nil {
			t.Fatal(err)
		}
		want := map[string]any{"bodyPattern": "rounded", "cornerEyePattern": "gear", "cornerEyeDotPattern": "circle", "margin": 2.0, "level": "Q"}
		if got := styleOf(t, m.last()); fmt.Sprint(got) != fmt.Sprint(want) {
			t.Errorf("style = %v, want %v", got, want)
		}
	})

	t.Run("leaves the caller's style alone", func(t *testing.T) {
		_, c := newMock(t)
		style := &Style{}
		if _, err := c.Render(ctx, "x", &RenderParams{Style: style}); err != nil {
			t.Fatal(err)
		}
		if style.BodyPattern != "" || style.Margin != nil {
			t.Errorf("the caller's style changed: %+v", style)
		}
	})

	t.Run("APIDefaults sends no style of its own", func(t *testing.T) {
		m, c := newMock(t)
		if _, err := c.Render(ctx, "x", &RenderParams{APIDefaults: true, Format: FormatPNG}); err != nil {
			t.Fatal(err)
		}
		req := m.last()
		if req.query.Has("style") || req.query.Get("format") != "png" {
			t.Errorf("query = %v", req.query)
		}
	})

	t.Run("an item's design isn't overridden by the defaults", func(t *testing.T) {
		m, c := newMock(t)
		if _, err := c.Render(ctx, "x", &RenderParams{Item: "theme:sunset", Style: &Style{FgColor: Color("#111827")}}); err != nil {
			t.Fatal(err)
		}
		want := map[string]any{"fgColor": "#111827"}
		if got := styleOf(t, m.last()); fmt.Sprint(got) != fmt.Sprint(want) {
			t.Errorf("style = %v, want %v", got, want)
		}
	})

	t.Run("frames, logos and the image's type", func(t *testing.T) {
		m, c := newMock(t)
		image, err := c.Render(ctx, "x", &RenderParams{Format: FormatEPS, Frame: "banner-bottom", FrameText: "Scan me", LogoIcon: "github"})
		if err != nil {
			t.Fatal(err)
		}
		if image.ContentType != "application/postscript" {
			t.Errorf("content type = %s", image.ContentType)
		}
		req := m.last()
		if req.query.Get("frame") != "banner-bottom" || req.query.Get("frameText") != "Scan me" || req.query.Get("logoIcon") != "github" {
			t.Errorf("query = %v", req.query)
		}
	})
}

func TestIterators(t *testing.T) {
	ctx := context.Background()
	spec := loadSpec(t)
	listExample := func(op string) map[string]any {
		media := spec.op(op).responses[200]["content"].(map[string]any)["application/json"].(map[string]any)
		example, _ := exampleOf(media, false, false)
		return example.(map[string]any)
	}
	// pageOf is a page of copies of the example's first item, with ids
	// first…first+n-1.
	pageOf := func(op string, first, n, total int) reply {
		example := listExample(op)
		item := example["data"].([]any)[0].(map[string]any)
		var items []any
		for i := range n {
			copied := map[string]any{}
			for key, value := range item {
				copied[key] = value
			}
			copied["id"] = fmt.Sprintf("item-%d", first+i)
			items = append(items, copied)
		}
		body, _ := json.Marshal(map[string]any{"data": items, "pagination": map[string]any{"total": total, "limit": n, "offset": first}, "notice": "CC0"})
		return reply{status: 200, body: string(body)}
	}

	t.Run("Codes.All walks every page", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("listCodes", pageOf("listCodes", 0, 2, 5), pageOf("listCodes", 2, 2, 5), pageOf("listCodes", 4, 1, 5))
		var ids []string
		for code, err := range c.Codes.All(ctx, &CodeListParams{Status: "all", Limit: 2}) {
			if err != nil {
				t.Fatal(err)
			}
			ids = append(ids, code.ID)
		}
		if !slices.Equal(ids, []string{"item-0", "item-1", "item-2", "item-3", "item-4"}) {
			t.Errorf("ids = %v", ids)
		}
		var offsets []string
		for _, req := range m.received() {
			offsets = append(offsets, req.query.Get("offset")+"/"+req.query.Get("limit")+"/"+req.query.Get("status"))
		}
		if !slices.Equal(offsets, []string{"/2/all", "2/2/all", "4/2/all"}) {
			t.Errorf("offset/limit/status = %v", offsets)
		}
	})

	t.Run("All uses pages of 100 by default", func(t *testing.T) {
		m, c := newMock(t)
		for _, err := range c.Codes.All(ctx, nil) {
			if err != nil {
				t.Fatal(err)
			}
		}
		if got := m.last().query.Get("limit"); got != "100" {
			t.Errorf("limit = %q", got)
		}
	})

	t.Run("breaking out stops fetching", func(t *testing.T) {
		m, c := newMock(t)
		m.queue("listBarcodes", pageOf("listBarcodes", 0, 2, 10), pageOf("listBarcodes", 2, 2, 10))
		for _, err := range c.Barcodes.All(ctx, nil) {
			if err != nil {
				t.Fatal(err)
			}
			break
		}
		if n := len(m.received()); n != 1 {
			t.Errorf("%d requests, want 1", n)
		}
	})

	t.Run("an error ends the walk", func(t *testing.T) {
		m, c := newMock(t, WithMaxRetries(0))
		m.queue("listCommunityItems", pageOf("listCommunityItems", 0, 2, 10), reply{status: 500, body: errorBody})
		var items int
		var last error
		for _, err := range c.Community.All(ctx, &CommunityListParams{Type: CommunityTheme}) {
			if err != nil {
				last = err
				continue
			}
			items++
		}
		if items != 2 || !errors.Is(last, ErrServer) {
			t.Errorf("items = %d, err = %v", items, last)
		}
		if got := m.received()[0].query.Get("limit"); got != "50" {
			t.Errorf("community page size = %q", got)
		}
	})

	t.Run("ScanEvents follows nextBefore", func(t *testing.T) {
		m, c := newMock(t)
		media := spec.op("getCodeScans").responses[200]["content"].(map[string]any)["application/json"].(map[string]any)
		example, _ := exampleOf(media, false, false)
		page := func(events []map[string]any, next any) reply {
			data := map[string]any{}
			for key, value := range example.(map[string]any)["data"].(map[string]any) {
				data[key] = value
			}
			data["events"] = events
			data["nextBefore"] = next
			body, _ := json.Marshal(map[string]any{"data": data})
			return reply{status: 200, body: string(body)}
		}
		event := func(at string) map[string]any {
			return map[string]any{"scannedAt": at, "country": "DE", "region": nil, "city": nil, "deviceType": "mobile", "os": nil, "browser": nil, "referer": nil, "source": "qr", "latitude": nil, "longitude": nil, "locationAccuracyM": nil, "locationSource": nil}
		}
		m.queue("getCodeScans",
			page([]map[string]any{event("2026-12-05T10:00:00.000Z"), event("2026-12-04T10:00:00.000Z")}, "2026-12-04T10:00:00.000Z"),
			page([]map[string]any{event("2026-12-01T09:30:00.000Z")}, nil),
		)
		var times []string
		for event, err := range c.Codes.ScanEvents(ctx, "c1", Range7Days, 2) {
			if err != nil {
				t.Fatal(err)
			}
			times = append(times, event.ScannedAt.Format(time.RFC3339))
		}
		if !slices.Equal(times, []string{"2026-12-05T10:00:00Z", "2026-12-04T10:00:00Z", "2026-12-01T09:30:00Z"}) {
			t.Errorf("times = %v", times)
		}
		requests := m.received()
		if len(requests) != 2 || requests[0].query.Has("before") || requests[1].query.Get("before") != "2026-12-04T10:00:00Z" || requests[1].query.Get("limit") != "2" {
			t.Errorf("queries = %v, %v", requests[0].query, requests[len(requests)-1].query)
		}
	})

	t.Run("Page.HasMore", func(t *testing.T) {
		if (&Page[int]{Data: []int{1, 2}, Total: 2}).HasMore() || !(&Page[int]{Data: []int{1}, Total: 2}).HasMore() {
			t.Error("HasMore")
		}
	})
}
