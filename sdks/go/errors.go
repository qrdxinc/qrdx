package qrdx

import (
	"cmp"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"
)

// ErrMissingAPIKey is returned, before anything is sent, by a call that
// needs an API key when the client has none.
var ErrMissingAPIKey = errors.New("qrdx: this call needs an API key: pass qrdx.WithAPIKey or set QRDX_API_KEY")

// Sentinels an [*APIError] matches with [errors.Is], by HTTP status.
var (
	ErrBadRequest           = errors.New("qrdx: bad request")            // 400: VALIDATION_ERROR, INVALID_SLUG, DOMAIN_NOT_VERIFIED…
	ErrUnauthorized         = errors.New("qrdx: unauthorized")           // 401: UNAUTHORIZED (no key) or INVALID_TOKEN
	ErrPaymentRequired      = errors.New("qrdx: payment required")       // 402: PLAN_REQUIRED, LIMIT_REACHED, CODE_FROZEN, AI_ART_CREDITS_EXHAUSTED
	ErrForbidden            = errors.New("qrdx: forbidden")              // 403: INSUFFICIENT_SCOPE, FORBIDDEN…
	ErrNotFound             = errors.New("qrdx: not found")              // 404: NOT_FOUND or INVALID_SID
	ErrConflict             = errors.New("qrdx: conflict")               // 409: SLUG_TAKEN, NO_CUSTOM_DOMAIN, PATH_ALIAS_TAKEN, PATH_ALIAS_LIMIT
	ErrPayloadTooLarge      = errors.New("qrdx: payload too large")      // 413
	ErrUnsupportedMediaType = errors.New("qrdx: unsupported media type") // 415
	ErrUnprocessable        = errors.New("qrdx: unprocessable entity")   // 422: UNSAFE_DESTINATION
	ErrRateLimited          = errors.New("qrdx: rate limited")           // 429: RATE_LIMITED and the AI art limits
	ErrServer               = errors.New("qrdx: server error")           // 5xx
)

var statusErrors = map[int]error{
	http.StatusBadRequest:            ErrBadRequest,
	http.StatusUnauthorized:          ErrUnauthorized,
	http.StatusPaymentRequired:       ErrPaymentRequired,
	http.StatusForbidden:             ErrForbidden,
	http.StatusNotFound:              ErrNotFound,
	http.StatusConflict:              ErrConflict,
	http.StatusRequestEntityTooLarge: ErrPayloadTooLarge,
	http.StatusUnsupportedMediaType:  ErrUnsupportedMediaType,
	http.StatusUnprocessableEntity:   ErrUnprocessable,
	http.StatusTooManyRequests:       ErrRateLimited,
}

// APIError is an error answer from the QRdx API.
//
// Code is the API's stable error code ("VALIDATION_ERROR", "RATE_LIMITED"…,
// listed at https://qrdx.dev/docs/developers/errors); Message is written for
// people and may be reworded.
type APIError struct {
	// StatusCode is the HTTP status.
	StatusCode int
	Code       string
	Message    string
	// Data holds the error's details, such as the fields that failed
	// validation, when the API sent any.
	Data json.RawMessage
	// Docs links to the error's documentation, when the API sent it.
	Docs string
	// Body is the whole error answer.
	Body []byte
	// Header is the answer's headers, X-RateLimit-* among them.
	Header http.Header
	// RetryAfter is the wait Retry-After asked for, or 0 when it wasn't sent.
	RetryAfter time.Duration
}

func (e *APIError) Error() string {
	return fmt.Sprintf("qrdx: %d %s: %s", e.StatusCode, e.Code, e.Message)
}

// Is reports whether target is the sentinel for e's status, such as
// [ErrNotFound] for a 404 or [ErrServer] for any 5xx.
func (e *APIError) Is(target error) bool {
	if e.StatusCode >= 500 {
		return target == ErrServer
	}
	sentinel, ok := statusErrors[e.StatusCode]
	return ok && target == sentinel
}

func (c *Client) errorFor(resp *response) *APIError {
	var body struct {
		Code             string          `json:"code"`
		Message          string          `json:"message"`
		Data             json.RawMessage `json:"data"`
		Docs             string          `json:"docs"`
		Error            string          `json:"error"`
		ErrorDescription string          `json:"error_description"`
	}
	// An answer that isn't the API's JSON (a proxy's HTML page) still makes
	// an error, with the status's own text.
	_ = json.Unmarshal(resp.body, &body)
	err := &APIError{
		StatusCode: resp.status,
		Code:       cmp.Or(body.Code, body.Error, "UNKNOWN"),
		Message:    cmp.Or(body.Message, body.ErrorDescription, http.StatusText(resp.status)),
		Data:       body.Data,
		Docs:       body.Docs,
		Body:       resp.body,
		Header:     resp.header,
	}
	if after, ok := parseRetryAfter(resp.header.Get("Retry-After"), c.now()); ok {
		err.RetryAfter = after
	}
	return err
}

// ConnectionError is a request that got no answer from the API: a network
// error, a timeout or a cancelled context, after any retries. It unwraps to
// the cause, so errors.Is(err, context.DeadlineExceeded) works.
type ConnectionError struct {
	Method string
	URL    string
	Err    error
}

func (e *ConnectionError) Error() string {
	return fmt.Sprintf("qrdx: %s %s: %v", e.Method, e.URL, e.Err)
}

func (e *ConnectionError) Unwrap() error { return e.Err }
