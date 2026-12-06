package webhook_test

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"time"

	"qrdx.dev/go/webhook"
)

// A net/http handler for QRdx's deliveries. Read the raw body before
// anything parses it.
func Example() {
	const secret = "whsec_example" // the hook's secret, from Hooks.Create

	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
		if err != nil {
			http.Error(w, "can't read the body", http.StatusBadRequest)
			return
		}
		event, err := webhook.ConstructEvent(body, r.Header.Get(webhook.SignatureHeader), secret)
		if err != nil {
			http.Error(w, "bad signature", http.StatusBadRequest)
			return
		}
		fmt.Println("received", event.Type, event.ID)
		w.WriteHeader(http.StatusNoContent)
	})

	// What QRdx sends, signed as it signs
	body := `{"id":"evt_1","type":"scan.created","created_at":"2026-12-07T09:00:00.000Z","data":{"code_id":"c1"}}`
	req := httptest.NewRequest(http.MethodPost, "/hooks/qrdx", strings.NewReader(body))
	req.Header.Set(webhook.SignatureHeader, webhook.Sign([]byte(body), secret, time.Now()))
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, req)
	fmt.Println(recorder.Code)

	// The same body with another signature is refused
	req = httptest.NewRequest(http.MethodPost, "/hooks/qrdx", strings.NewReader(body))
	req.Header.Set(webhook.SignatureHeader, webhook.Sign([]byte(body), "whsec_other", time.Now()))
	recorder = httptest.NewRecorder()
	handler.ServeHTTP(recorder, req)
	fmt.Println(recorder.Code)
	// Output:
	// received scan.created evt_1
	// 204
	// 400
}
