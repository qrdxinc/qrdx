// Package webhook checks that a webhook delivery came from QRdx
// (https://qrdx.dev/docs/webhooks#verify-signatures).
//
// Each delivery carries an X-QRdx-Signature header, t=<timestamp>,v1=<hex>,
// where v1 is the HMAC-SHA256 of "<timestamp>.<raw body>" keyed with the
// endpoint's signing secret. [Verify] reads the header as QRdx's own check
// does: any v1 may match, t must be ASCII digits, and the timestamp must be
// within five minutes of now.
//
//	func handle(w http.ResponseWriter, r *http.Request) {
//		body, err := io.ReadAll(r.Body)
//		if err != nil {
//			http.Error(w, "can't read the body", http.StatusBadRequest)
//			return
//		}
//		event, err := webhook.ConstructEvent(body, r.Header.Get(webhook.SignatureHeader), secret)
//		if err != nil {
//			http.Error(w, "bad signature", http.StatusBadRequest)
//			return
//		}
//		// event.Type, event.Data…
//	}
package webhook

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	qrdx "qrdx.dev/go"
)

// SignatureHeader is the header that carries a delivery's signature.
const SignatureHeader = "X-QRdx-Signature"

// DefaultTolerance is how far a signature's timestamp may be from now.
const DefaultTolerance = 5 * time.Minute

// ErrInvalidSignature is matched, with [errors.Is], by every error [Verify]
// returns; the more specific errors below say why.
var ErrInvalidSignature = errors.New("webhook: invalid signature")

// The reasons a delivery is refused. Each matches [ErrInvalidSignature].
var (
	ErrNoSecret        = &signatureError{"no signing secret given"}
	ErrNoHeader        = &signatureError{"no " + SignatureHeader + " header"}
	ErrMalformedHeader = &signatureError{SignatureHeader + " has no timestamp or no v1 signature"}
	ErrTimestamp       = &signatureError{"the timestamp is outside the tolerance (check the server's clock)"}
	ErrNoMatch         = &signatureError{"no signature matches (hash the raw body, with the current secret)"}
)

type signatureError struct{ reason string }

func (e *signatureError) Error() string { return "webhook: " + e.reason }

func (e *signatureError) Is(target error) bool { return target == ErrInvalidSignature }

type options struct {
	tolerance time.Duration
	now       time.Time
}

// An Option changes how [Verify] checks a delivery.
type Option func(*options)

// WithTolerance sets how far the timestamp may be from now (five minutes by
// default).
func WithTolerance(d time.Duration) Option {
	return func(o *options) { o.tolerance = d }
}

// WithNow checks the timestamp against t instead of the current time.
func WithNow(t time.Time) Option {
	return func(o *options) { o.now = t }
}

// Verify returns nil when header (X-QRdx-Signature) signs payload with
// secret, and an error matching [ErrInvalidSignature] otherwise. payload is
// the raw request body, before any JSON parsing: a body that was parsed and
// written again no longer matches.
func Verify(payload []byte, header, secret string, opts ...Option) error {
	o := options{tolerance: DefaultTolerance}
	for _, opt := range opts {
		opt(&o)
	}
	if o.now.IsZero() {
		o.now = time.Now()
	}
	if secret == "" {
		return ErrNoSecret
	}
	if header == "" {
		return ErrNoHeader
	}
	timestamp, signatures, ok := parse(header)
	if !ok {
		return ErrMalformedHeader
	}
	now := float64(o.now.UnixMilli()) / 1000
	if math.Abs(now-timestamp) > o.tolerance.Seconds() {
		return ErrTimestamp
	}
	expected := []byte(signature(payload, secret, int64(timestamp)))
	matched := false
	for _, candidate := range signatures {
		// Constant time for signatures of the expected length; checks them all
		if hmac.Equal([]byte(candidate), expected) {
			matched = true
		}
	}
	if !matched {
		return ErrNoMatch
	}
	return nil
}

// parse reads the header as the server's verifySignature does: parts split
// on ",", each trimmed and split on "=" (anything after a second "=" is
// dropped), the last all-digit t and every non-empty v1.
func parse(header string) (timestamp float64, signatures []string, ok bool) {
	found := false
	for part := range strings.SplitSeq(header, ",") {
		fields := strings.Split(strings.TrimFunc(part, isJSSpace), "=")
		key, value := fields[0], ""
		if len(fields) > 1 {
			value = fields[1]
		}
		if key == "t" && value != "" && isDigits(value) {
			// Like JavaScript's Number(): digits past float64's range become
			// +Inf, which no tolerance accepts
			timestamp, _ = strconv.ParseFloat(value, 64)
			found = true
		}
		if key == "v1" && value != "" {
			signatures = append(signatures, value)
		}
	}
	return timestamp, signatures, found && len(signatures) > 0
}

func isDigits(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

// isJSSpace is the white space JavaScript's String.prototype.trim removes.
func isJSSpace(r rune) bool {
	switch r {
	case '\t', '\n', '\v', '\f', '\r', ' ', '\u00a0', '\u1680', '\u2028', '\u2029', '\u202f', '\u205f', '\u3000', '\ufeff':
		return true
	}
	return r >= '\u2000' && r <= '\u200a'
}

// signature is the hex HMAC-SHA256 of "<timestamp>.<payload>".
func signature(payload []byte, secret string, timestamp int64) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(strconv.FormatInt(timestamp, 10) + "."))
	mac.Write(payload)
	return hex.EncodeToString(mac.Sum(nil))
}

// Sign returns the X-QRdx-Signature header QRdx would send for payload at
// time t, for your own tests.
func Sign(payload []byte, secret string, t time.Time) string {
	timestamp := t.Unix()
	return fmt.Sprintf("t=%d,v1=%s", timestamp, signature(payload, secret, timestamp))
}

// ConstructEvent verifies the delivery, then returns its parsed body.
func ConstructEvent(payload []byte, header, secret string, opts ...Option) (qrdx.WebhookEvent, error) {
	var event qrdx.WebhookEvent
	if err := Verify(payload, header, secret, opts...); err != nil {
		return event, err
	}
	if err := json.Unmarshal(payload, &event); err != nil {
		return event, fmt.Errorf("webhook: reading the event: %w", err)
	}
	return event, nil
}
