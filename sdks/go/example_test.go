package qrdx_test

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"

	qrdx "qrdx.dev/go"
)

// fakeAPI answers every request with body, so the examples run without the
// network. Real code leaves out WithBaseURL.
func fakeAPI(status int, contentType, body string) *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", contentType)
		w.WriteHeader(status)
		_, _ = fmt.Fprint(w, body)
	}))
}

func Example() {
	api := fakeAPI(201, "application/json", `{"data":{"id":"cm4code","slug":"x7Kp2","shortLink":"https://qrdx.dev/q/x7Kp2","defaultShortLink":null,"nfcLink":"https://qrdx.dev/q/x7Kp2?src=nfc","domain":null,"destinationUrl":"https://example.com/menu","title":"Menu","contentType":"url","kind":"redirect","pageId":null,"status":"active","style":null,"scanCount":0,"lastScannedAt":null,"archivedAt":null,"createdAt":"2026-12-07T09:00:00.000Z","updatedAt":"2026-12-07T09:00:00.000Z","organizationId":null,"preciseLocation":false,"frozen":false}}`)
	defer api.Close()

	client := qrdx.NewClient(qrdx.WithAPIKey("qrdx_example"), qrdx.WithBaseURL(api.URL))
	code, err := client.Codes.Create(context.Background(), qrdx.CodeInput{
		DestinationURL: "https://example.com/menu",
		Title:          "Menu",
		Style: &qrdx.Style{
			BodyPattern: "rounded",
			FgColor:     qrdx.Color("#1d4ed8"),
			Margin:      qrdx.Ptr(2.0),
		},
	}, nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(code.ShortLink)
	// Output: https://qrdx.dev/q/x7Kp2
}

func ExampleClient_Render() {
	api := fakeAPI(200, "image/svg+xml", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29"></svg>`)
	defer api.Close()

	client := qrdx.NewClient(qrdx.WithBaseURL(api.URL)) // renders need no key
	image, err := client.Render(context.Background(), "https://example.com", &qrdx.RenderParams{
		Style: &qrdx.Style{
			DotColor: qrdx.LinearGradient{
				Angle: qrdx.Ptr(45.0),
				Stops: []qrdx.GradientStop{{Color: "#1d4ed8", Offset: 0}, {Color: "#9333ea", Offset: 100}},
			},
		},
		Frame:     "banner-bottom",
		FrameText: "Scan me",
	})
	if err != nil {
		log.Fatal(err)
	}
	// os.WriteFile("menu.svg", image.Data, 0o644) saves it
	fmt.Println(image.ContentType, len(image.Data) > 0)
	// Output: image/svg+xml true
}

func ExampleCodesService_All() {
	api := fakeAPI(200, "application/json", `{"data":[{"id":"c1","slug":"a","shortLink":"https://qrdx.dev/q/a","defaultShortLink":null,"nfcLink":"https://qrdx.dev/q/a?src=nfc","domain":null,"destinationUrl":"https://example.com/a","title":null,"contentType":"url","kind":"redirect","pageId":null,"status":"active","style":null,"scanCount":12,"lastScannedAt":null,"archivedAt":null,"createdAt":"2026-12-07T09:00:00.000Z","updatedAt":"2026-12-07T09:00:00.000Z","organizationId":null,"preciseLocation":false,"frozen":false}],"pagination":{"total":1,"limit":100,"offset":0}}`)
	defer api.Close()

	client := qrdx.NewClient(qrdx.WithAPIKey("qrdx_example"), qrdx.WithBaseURL(api.URL))
	for code, err := range client.Codes.All(context.Background(), &qrdx.CodeListParams{Status: "all"}) {
		if err != nil {
			log.Fatal(err)
		}
		fmt.Println(code.ID, code.ScanCount)
	}
	// Output: c1 12
}

func ExampleAPIError() {
	api := fakeAPI(404, "application/json", `{"code":"NOT_FOUND","message":"No code with that id","status":404}`)
	defer api.Close()

	client := qrdx.NewClient(qrdx.WithAPIKey("qrdx_example"), qrdx.WithBaseURL(api.URL))
	_, err := client.Codes.Get(context.Background(), "cm4missing")

	var apiErr *qrdx.APIError
	if errors.As(err, &apiErr) {
		fmt.Println(apiErr.StatusCode, apiErr.Code)
	}
	fmt.Println(errors.Is(err, qrdx.ErrNotFound))
	// Output:
	// 404 NOT_FOUND
	// true
}

func ExampleCodeUpdate() {
	api := fakeAPI(200, "application/json", `{"data":{"id":"c1","slug":"a","shortLink":"https://qrdx.dev/q/a","defaultShortLink":null,"nfcLink":"https://qrdx.dev/q/a?src=nfc","domain":null,"destinationUrl":"https://example.com/b","title":null,"contentType":"url","kind":"redirect","pageId":null,"status":"active","style":null,"scanCount":0,"lastScannedAt":null,"archivedAt":null,"createdAt":"2026-12-07T09:00:00.000Z","updatedAt":"2026-12-07T09:05:00.000Z","organizationId":null,"preciseLocation":false,"frozen":false}}`)
	defer api.Close()

	client := qrdx.NewClient(qrdx.WithAPIKey("qrdx_example"), qrdx.WithBaseURL(api.URL))
	// Point the code somewhere else and clear its title; the rest stays.
	code, err := client.Codes.Update(context.Background(), "c1", qrdx.CodeUpdate{
		DestinationURL: "https://example.com/b",
		Title:          qrdx.Clear[string](),
	})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(code.DestinationURL, code.Title == nil)
	// Output: https://example.com/b true
}
