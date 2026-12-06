package webhook_test

import (
	"errors"
	"strconv"
	"strings"
	"testing"
	"time"

	qrdx "qrdx.dev/go"
	"qrdx.dev/go/webhook"
)

// Signed by Node's crypto as QRdx's server signs a delivery
// (apps/app/lib/events/signature.ts, signPayload).
const (
	secret    = "whsec_test_0123456789abcdef"
	timestamp = 1765000000
	body      = `{"id":"evt_1","type":"scan.created","created_at":"2025-12-06T05:46:40.000Z","data":{"code_id":"abc123","country":"DE"}}`
	signature = "060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1"
)

var now = time.Unix(timestamp+10, 0)

// Each header was run through the server's own verifySignature (with the
// same secret, body and now); want is what it returned.
func TestVerifyMatchesTheServer(t *testing.T) {
	cases := []struct {
		name   string
		header string
		want   bool
	}{
		{"valid", "t=1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", true},
		{"second v1 matches", "t=1765000000,v1=deadbeef,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", true},
		{"spaces around parts", " t=1765000000 , v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1 ", true},
		{"tabs and nbsp around parts", "\tt=1765000000,\u00a0v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1\u3000", true},
		{"byte order mark trimmed", "\ufefft=1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", true},
		{"next line not trimmed", "\u0085t=1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"leading zeros in t", "t=0001765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", true},
		{"plus sign in t", "t=+1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"decimal t", "t=1765000000.0,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"negative t", "t=-1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"full-width digits in t", "t=１７６５０００００００,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"text after a second = in t", "t=1765000000=9,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", true},
		{"text after a second = in v1", "t=1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1=x", true},
		{"upper-case hex", "t=1765000000,v1=060DFA2C7BA5EA26CDEACD602D529A5BA02B232E6D941ECB55B7F24326CABBE1", false},
		{"upper-case key", "T=1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"no v1", "t=1765000000", false},
		{"empty v1", "t=1765000000,v1=", false},
		{"no t", "v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"empty t", "t=,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"only commas", ",,,", false},
		{"non-ASCII part elsewhere", "t=1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1,x=é", true},
		{"non-ASCII v1", "t=1765000000,v1=é60dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"400-digit t", "t=" + strings.Repeat("9", 400) + ",v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", false},
		{"later t wins", "t=1,t=1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", true},
		{"non-digit t ignored after a good one", "t=1765000000,t=abc,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe1", true},
		{"old timestamp", "t=1764999699,v1=9d58f1892f065a4b4eca5fdc268946a6fdbb4fa8c9d5805a658e53ab7f7df0a8", false},
		{"future timestamp", "t=1765000311,v1=c7f310136c59ac70ae34ebd2fcf7dd4b09d902d6b658e665ab7711061ff2224e", false},
		{"edge of the window", "t=1764999710,v1=3a7dac0996db4c9437f69a9af633992466aaa4b89f316bfff1223c6285db4591", true},
		{"other secret", "t=1765000000,v1=deaba249b4377b10073a356256f76a87ee731d5d143e69dc6792700c6d6d26a2", false},
		{"truncated signature", "t=1765000000,v1=060dfa2c7ba5ea26cdeacd602d529a5ba02b232e6d941ecb55b7f24326cabbe", false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			err := webhook.Verify([]byte(body), tc.header, secret, webhook.WithNow(now))
			if got := err == nil; got != tc.want {
				t.Fatalf("Verify(%q) = %v, want ok %v", tc.header, err, tc.want)
			}
			if err != nil && !errors.Is(err, webhook.ErrInvalidSignature) {
				t.Fatalf("error %v doesn't match ErrInvalidSignature", err)
			}
		})
	}
}

// More vectors from Node's crypto: other secrets, a body with non-ASCII
// text, an empty body.
func TestVerifyNodeVectors(t *testing.T) {
	cases := []struct {
		secret    string
		timestamp int64
		body      string
		v1        string
	}{
		{secret, timestamp, body, signature},
		{"whsec_AbC-_xyz", 1765000000, `{"id":"evt_2","type":"code.updated","created_at":"2025-12-06T05:46:40.000Z","data":{"title":"Café menu ☕"}}`, "8e0ac9661387405fbaea56bada7a52b66e951291656cf54fbc50ed24c963c06c"},
		{"s", 1700000000, "", "b24b50ecc2eed7dcb199629e32fdcd28a813bca432fe1c8ce9e5341dd6d48743"},
	}
	for _, tc := range cases {
		at := time.Unix(tc.timestamp, 0)
		header := "t=" + itoa(tc.timestamp) + ",v1=" + tc.v1
		if err := webhook.Verify([]byte(tc.body), header, tc.secret, webhook.WithNow(at)); err != nil {
			t.Errorf("Verify(%q) = %v", header, err)
		}
		if got := webhook.Sign([]byte(tc.body), tc.secret, at); got != header {
			t.Errorf("Sign = %q, want %q", got, header)
		}
	}
}

func TestVerifyReasons(t *testing.T) {
	header := webhook.Sign([]byte(body), secret, now)
	cases := []struct {
		name    string
		payload string
		header  string
		secret  string
		opts    []webhook.Option
		want    error
	}{
		{"no secret", body, header, "", nil, webhook.ErrNoSecret},
		{"no header", body, "", secret, nil, webhook.ErrNoHeader},
		{"malformed header", body, "garbage", secret, nil, webhook.ErrMalformedHeader},
		{"too old", body, header, secret, []webhook.Option{webhook.WithNow(now.Add(6 * time.Minute))}, webhook.ErrTimestamp},
		{"tolerance widened", body, header, secret, []webhook.Option{webhook.WithNow(now.Add(6 * time.Minute)), webhook.WithTolerance(10 * time.Minute)}, nil},
		{"body changed", body + " ", header, secret, nil, webhook.ErrNoMatch},
		{"secret changed", body, header, secret + "x", nil, webhook.ErrNoMatch},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			opts := append([]webhook.Option{webhook.WithNow(now)}, tc.opts...)
			err := webhook.Verify([]byte(tc.payload), tc.header, tc.secret, opts...)
			if !errors.Is(err, tc.want) {
				t.Fatalf("Verify = %v, want %v", err, tc.want)
			}
		})
	}
}

func TestVerifyUsesTheClock(t *testing.T) {
	header := webhook.Sign([]byte(body), secret, time.Now())
	if err := webhook.Verify([]byte(body), header, secret); err != nil {
		t.Fatalf("a header signed just now: %v", err)
	}
	if err := webhook.Verify([]byte(body), "t="+itoa(timestamp)+",v1="+signature, secret); !errors.Is(err, webhook.ErrTimestamp) {
		t.Fatalf("a header from 2025: %v, want ErrTimestamp", err)
	}
}

func TestConstructEvent(t *testing.T) {
	header := "t=" + itoa(timestamp) + ",v1=" + signature
	event, err := webhook.ConstructEvent([]byte(body), header, secret, webhook.WithNow(now))
	if err != nil {
		t.Fatal(err)
	}
	if event.ID != "evt_1" || event.Type != qrdx.EventScanCreated || event.CreatedAt.Unix() != timestamp {
		t.Fatalf("event = %+v", event)
	}
	if string(event.Data) != `{"code_id":"abc123","country":"DE"}` {
		t.Fatalf("data = %s", event.Data)
	}
	if _, err := webhook.ConstructEvent([]byte(body), header, "whsec_other", webhook.WithNow(now)); !errors.Is(err, webhook.ErrNoMatch) {
		t.Fatalf("other secret: %v", err)
	}
	notJSON := []byte("not json")
	signed := webhook.Sign(notJSON, secret, now)
	if _, err := webhook.ConstructEvent(notJSON, signed, secret, webhook.WithNow(now)); err == nil || errors.Is(err, webhook.ErrInvalidSignature) {
		t.Fatalf("a signed body that isn't JSON: %v", err)
	}
}

// A huge header is refused or accepted like any other, never a panic.
func TestVerifyLongHeaders(t *testing.T) {
	long := strings.Repeat(",", 1<<20) + "t=" + itoa(timestamp) + ",v1=" + signature
	if err := webhook.Verify([]byte(body), long, secret, webhook.WithNow(now)); err != nil {
		t.Fatalf("a valid header after a megabyte of commas: %v", err)
	}
	junk := strings.Repeat("v1=ÿþ,", 1<<16)
	if err := webhook.Verify([]byte(body), junk, secret, webhook.WithNow(now)); !errors.Is(err, webhook.ErrMalformedHeader) {
		t.Fatalf("invalid UTF-8 and no t: %v", err)
	}
}

func FuzzVerify(f *testing.F) {
	f.Add("t=" + itoa(timestamp) + ",v1=" + signature)
	f.Add("t=,v1=")
	f.Add("ÿ=þ")
	f.Fuzz(func(t *testing.T, header string) {
		_ = webhook.Verify([]byte(body), header, secret, webhook.WithNow(now))
	})
}

func itoa(n int64) string { return strconv.FormatInt(n, 10) }
