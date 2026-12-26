package qrdx

import (
	"context"
	"encoding/json"
	"net/url"
	"strings"
	"testing"
	"time"
)

// Each case calls one operation against the mock, which checks the request
// against the document and answers with its example; check looks at what
// the client made of the answer.
func TestEveryOperation(t *testing.T) {
	m, c := newMock(t)
	ctx := context.Background()
	cases := []struct {
		op    string
		call  func() (any, error)
		check func(t *testing.T, result any, req recorded)
	}{
		{"getQrImage", func() (any, error) {
			return c.Render(ctx, "https://example.com", &RenderParams{
				Style: &Style{FgColor: Color("#1d4ed8"), DotColor: LinearGradient{Angle: Ptr(45.0), Stops: []GradientStop{{"#1d4ed8", 0}, {"#9333ea", 100}}}},
				Size:  256,
			})
		}, func(t *testing.T, result any, req recorded) {
			image := result.(*Image)
			if image.ContentType != "image/svg+xml" || !strings.Contains(string(image.Data), "<svg") {
				t.Errorf("image = %s %.40q", image.ContentType, image.Data)
			}
			if req.query.Get("size") != "256" || req.query.Get("data") != "https://example.com" {
				t.Errorf("query = %v", req.query)
			}
		}},
		{"listCommunityItems", func() (any, error) {
			return c.Community.List(ctx, &CommunityListParams{Type: CommunityFrame, Q: "wifi", Tag: "cafe", Limit: 10, Offset: 20})
		}, func(t *testing.T, result any, req recorded) {
			page := result.(*Page[CommunityItem])
			if len(page.Data) == 0 || page.Data[0].ID == "" || page.Total == 0 {
				t.Errorf("page = %+v", page)
			}
			wantQuery(t, req, "type=frame&q=wifi&tag=cafe&limit=10&offset=20")
		}},
		{"getCommunityItem", func() (any, error) { return c.Community.Get(ctx, "frame:wifi-card") },
			func(t *testing.T, result any, req recorded) {
				item := result.(*CommunityItemDetail)
				if item.ID == "" || item.Style == nil {
					t.Errorf("item = %+v", item)
				}
				wantPath(t, req, "/v1/community/items/frame:wifi-card")
			}},
		{"listCodes", func() (any, error) {
			return c.Codes.List(ctx, &CodeListParams{Status: "all", Q: "menu", Limit: 5, Offset: 10})
		}, func(t *testing.T, result any, req recorded) {
			page := result.(*Page[Code])
			if len(page.Data) == 0 || page.Data[0].ShortLink == "" || page.Limit == 0 {
				t.Errorf("page = %+v", page)
			}
			wantQuery(t, req, "status=all&q=menu&limit=5&offset=10")
		}},
		{"createCodes", func() (any, error) {
			return c.Codes.Create(ctx, CodeInput{
				DestinationURL: "https://example.com/menu",
				Title:          "Menu",
				Style:          &Style{BodyPattern: "rounded", Margin: Ptr(0.0), BgColor: Color("#ffffff"), EyeColors: &EyeColors{TopLeft: &EyePaints{Outer: SolidColor{"#ef4444"}}}},
			}, nil)
		}, func(t *testing.T, result any, req recorded) {
			if code := result.(*Code); code.ID == "" || code.CreatedAt.IsZero() {
				t.Errorf("code = %+v", code)
			}
			if !isUUID(req.header.Get("Idempotency-Key")) {
				t.Errorf("Idempotency-Key = %q", req.header.Get("Idempotency-Key"))
			}
			if !strings.Contains(string(req.body), `"margin":0`) {
				t.Errorf("a margin of 0 is sent: %s", req.body)
			}
		}},
		{"createCodes", func() (any, error) {
			return c.Codes.CreateMany(ctx, []CodeInput{{DestinationURL: "https://example.com/a"}, {DestinationURL: "https://example.com/b", Slug: "b"}}, &CreateOptions{IdempotencyKey: "batch-7"})
		}, func(t *testing.T, result any, req recorded) {
			if req.header.Get("Idempotency-Key") != "batch-7" || req.header.Get("Prefer") != "" {
				t.Errorf("headers = %v", req.header)
			}
			if !strings.HasPrefix(string(req.body), "[") {
				t.Errorf("body = %s", req.body)
			}
			if codes := result.([]Code); len(codes) == 0 || codes[0].UpdatedAt.IsZero() {
				t.Errorf("codes = %+v", codes)
			}
		}},
		{"createCodes", func() (any, error) {
			return c.Codes.CreateManyMinimal(ctx, []CodeInput{{DestinationURL: "https://example.com/a"}}, &CreateOptions{IdempotencyKey: "batch-8"})
		}, func(t *testing.T, result any, req recorded) {
			if req.header.Get("Idempotency-Key") != "batch-8" || req.header.Get("Prefer") != "return=minimal" {
				t.Errorf("headers = %v", req.header)
			}
			if !strings.HasPrefix(string(req.body), "[") {
				t.Errorf("body = %s", req.body)
			}
			if codes := result.([]CodeSummary); len(codes) == 0 || codes[0].ID == "" || codes[0].CreatedAt.IsZero() {
				t.Errorf("summaries = %+v", codes)
			}
		}},
		{"getCode", func() (any, error) { return c.Codes.Get(ctx, "abc/def") },
			func(t *testing.T, result any, req recorded) {
				if result.(*Code).ID == "" {
					t.Error("no code")
				}
				wantPath(t, req, "/v1/codes/abc%2Fdef")
			}},
		{"updateCode", func() (any, error) {
			return c.Codes.Update(ctx, "c1", CodeUpdate{Title: Clear[string](), DomainID: Set("dom_1"), Archived: Ptr(false)})
		}, func(t *testing.T, result any, req recorded) {
			wantJSON(t, req.body, `{"title":null,"domainId":"dom_1","archived":false}`)
		}},
		{"deleteCode", func() (any, error) { return c.Codes.Delete(ctx, "c1") },
			func(t *testing.T, result any, req recorded) {
				if d := result.(*Deleted); !d.Deleted || d.ID == "" {
					t.Errorf("deleted = %+v", d)
				}
			}},
		{"getCodeScans", func() (any, error) {
			return c.Codes.Scans(ctx, "c1", &ScanParams{Range: Range7Days, Limit: 50, Before: time.Date(2026, 11, 30, 12, 0, 0, 0, time.UTC)})
		}, func(t *testing.T, result any, req recorded) {
			if scans := result.(*ScanAnalytics); scans.CodeID == "" || len(scans.Series) == 0 {
				t.Errorf("scans = %+v", scans)
			}
			wantQuery(t, req, "range=7d&limit=50&before=2026-11-30T12:00:00Z")
		}},
		{"getCodeHealth", func() (any, error) {
			return c.Codes.Health(ctx, &HealthParams{Type: HealthDestination, Severity: SeverityCritical, Limit: 20})
		}, func(t *testing.T, result any, req recorded) {
			report := result.(*HealthReport)
			if len(report.Issues) == 0 || report.Issues[0].Fix.URL == "" || report.Summary.Codes == 0 || report.URL == "" {
				t.Errorf("report = %+v", report)
			}
			wantPath(t, req, "/v1/health")
			wantQuery(t, req, "type=destination&severity=critical&limit=20")
		}},
		{"listCodeAliases", func() (any, error) { return c.Aliases.List(ctx, "c1") },
			func(t *testing.T, result any, req recorded) {
				if aliases := result.([]PathAlias); len(aliases) == 0 || aliases[0].Path == "" {
					t.Errorf("aliases = %+v", aliases)
				}
			}},
		{"addCodeAlias", func() (any, error) { return c.Aliases.Add(ctx, "c1", "/r/abc") },
			func(t *testing.T, result any, req recorded) {
				wantJSON(t, req.body, `{"path":"/r/abc"}`)
			}},
		{"deleteCodeAlias", func() (any, error) { return c.Aliases.Delete(ctx, "c1", "al_1") },
			func(t *testing.T, result any, req recorded) {
				wantPath(t, req, "/v1/codes/c1/aliases/al_1")
			}},
		{"createConversion", func() (any, error) {
			return c.Conversions.Create(ctx, ConversionParams{SID: "s_1", Name: "purchase", Value: "19.99", Currency: "EUR", ID: "order-1", Metadata: map[string]any{"plan": "pro", "seats": 3, "trial": false, "coupon": nil}})
		}, func(t *testing.T, result any, req recorded) {
			if conversion := result.(*Conversion); conversion.ID == "" || conversion.CodeID == "" {
				t.Errorf("conversion = %+v", conversion)
			}
			wantJSON(t, req.body, `{"sid":"s_1","name":"purchase","value":"19.99","currency":"EUR","id":"order-1","metadata":{"coupon":null,"plan":"pro","seats":3,"trial":false}}`)
		}},
		{"listHooks", func() (any, error) { return c.Hooks.List(ctx) },
			func(t *testing.T, result any, req recorded) {
				if hooks := result.([]Hook); len(hooks) == 0 || hooks[0].TargetURL == "" {
					t.Errorf("hooks = %+v", hooks)
				}
			}},
		{"createHook", func() (any, error) {
			return c.Hooks.Create(ctx, "https://example.com/hook", EventScanCreated, EventCodeUpdated)
		}, func(t *testing.T, result any, req recorded) {
			if hook := result.(*CreatedHook); hook.Secret == "" || hook.ID == "" {
				t.Errorf("hook = %+v", hook)
			}
			wantJSON(t, req.body, `{"target_url":"https://example.com/hook","events":["scan.created","code.updated"]}`)
		}},
		{"getHook", func() (any, error) { return c.Hooks.Get(ctx, "h1") },
			func(t *testing.T, result any, req recorded) {
				if result.(*Hook).ID == "" {
					t.Error("no hook")
				}
			}},
		{"deleteHook", func() (any, error) { return nil, c.Hooks.Delete(ctx, "h1") },
			func(t *testing.T, result any, req recorded) { wantPath(t, req, "/v1/hooks/h1") }},
		{"getHookSamples", func() (any, error) { return c.Hooks.Samples(ctx, EventScanCreated) },
			func(t *testing.T, result any, req recorded) {
				samples := result.([]WebhookEvent)
				if len(samples) == 0 || samples[0].Type == "" || len(samples[0].Data) == 0 {
					t.Errorf("samples = %+v", samples)
				}
				wantQuery(t, req, "event=scan.created")
			}},
		{"getTriggerSamples", func() (any, error) { return c.Hooks.TriggerSamples(ctx, "new_scan") },
			func(t *testing.T, result any, req recorded) {
				samples := result.([]WebhookEvent)
				if len(samples) == 0 || samples[0].Type == "" {
					t.Errorf("samples = %+v", samples)
				}
				wantPath(t, req, "/v1/hooks/triggers/new_scan")
			}},
		{"subscribeTrigger", func() (any, error) {
			return c.Hooks.SubscribeTrigger(ctx, "new_scan", "https://example.com/hook")
		}, func(t *testing.T, result any, req recorded) {
			if result.(*CreatedHook).Secret == "" {
				t.Error("no secret")
			}
			wantPath(t, req, "/v1/hooks/triggers/new_scan")
		}},
		{"unsubscribeTrigger", func() (any, error) {
			return nil, c.Hooks.UnsubscribeTrigger(ctx, "new_scan", "h1")
		}, func(t *testing.T, result any, req recorded) {
			wantPath(t, req, "/v1/hooks/triggers/new_scan/h1")
		}},
		{"runAction", func() (any, error) {
			return c.Actions.Run(ctx, "create_dynamic_code", map[string]any{
				"destinationUrl": "https://example.com/menu",
				"title":          "Spring menu",
			})
		}, func(t *testing.T, result any, req recorded) {
			got := result.(map[string]any)
			if got["id"] == nil && got["image_url"] == nil {
				t.Errorf("action = %+v", result)
			}
			wantPath(t, req, "/v1/actions/create_dynamic_code")
		}},
		{"getProfile", func() (any, error) { return c.Me(ctx) },
			func(t *testing.T, result any, req recorded) {
				if profile := result.(*Profile); profile.Email == "" {
					t.Errorf("profile = %+v", profile)
				}
			}},
		{"listThemes", func() (any, error) { return c.Themes.List(ctx) },
			func(t *testing.T, result any, req recorded) {
				if themes := result.([]Theme); len(themes) == 0 || themes[0].Name == "" {
					t.Errorf("themes = %+v", themes)
				}
			}},
		{"getTheme", func() (any, error) { return c.Themes.Get(ctx, "th_1") },
			func(t *testing.T, result any, req recorded) { wantPath(t, req, "/v1/themes/th_1") }},
		{"getBrandKit", func() (any, error) { return c.Themes.BrandKit(ctx) },
			func(t *testing.T, result any, req recorded) { wantPath(t, req, "/v1/brand-kit") }},
		{"getBarcodeImage", func() (any, error) {
			return c.Barcodes.Render(ctx, BarcodeRenderParams{Format: BarcodeEAN13, Data: "4006381333931", Type: BarcodePNG, FG: "#000000", Scale: 3, Height: 12.5, QuietZone: Ptr(0), Text: Ptr(false), Rotate: Ptr(90)})
		}, func(t *testing.T, result any, req recorded) {
			if image := result.(*Image); image.ContentType != "image/png" || len(image.Data) == 0 {
				t.Errorf("image = %s", image.ContentType)
			}
			wantQuery(t, req, "format=ean13&data=4006381333931&type=png&fg=%23000000&scale=3&height=12.5&quietZone=0&text=false&rotate=90")
		}},
		{"createBarcodeImage", func() (any, error) {
			return c.Barcodes.RenderPost(ctx, BarcodeRenderParams{Format: BarcodeGS1128, Data: "(01)09501101530003", Text: Ptr(true), Rotate: Ptr(0)})
		}, func(t *testing.T, result any, req recorded) {
			wantJSON(t, req.body, `{"format":"gs1-128","data":"(01)09501101530003","text":true,"rotate":0}`)
		}},
		{"listBarcodes", func() (any, error) {
			return c.Barcodes.List(ctx, &BarcodeListParams{Status: "trash", Format: BarcodeCode128, FolderID: "f1", Limit: 10})
		}, func(t *testing.T, result any, req recorded) {
			if page := result.(*Page[Barcode]); len(page.Data) == 0 || page.Data[0].Format == "" {
				t.Errorf("page = %+v", page)
			}
			wantQuery(t, req, "status=trash&format=code128&folderId=f1&limit=10")
		}},
		{"createBarcode", func() (any, error) {
			return c.Barcodes.Create(ctx, BarcodeInput{Format: BarcodeEAN13, Value: "4006381333931", Title: "Shelf label", Options: &BarcodeOptionsInput{ShowText: Ptr(false), QuietZone: Ptr(0), Rotation: Ptr(270)}})
		}, func(t *testing.T, result any, req recorded) {
			wantJSON(t, req.body, `{"format":"ean13","value":"4006381333931","title":"Shelf label","options":{"showText":false,"quietZone":0,"rotation":270}}`)
		}},
		{"getBarcode", func() (any, error) { return c.Barcodes.Get(ctx, "b1") },
			func(t *testing.T, result any, req recorded) {
				if barcode := result.(*Barcode); barcode.Options.Foreground == "" {
					t.Errorf("barcode = %+v", barcode)
				}
			}},
		{"updateBarcode", func() (any, error) {
			return c.Barcodes.Update(ctx, "b1", BarcodeUpdate{Value: "4006381333948", FolderID: Clear[string]()})
		}, func(t *testing.T, result any, req recorded) {
			wantJSON(t, req.body, `{"value":"4006381333948","folderId":null}`)
		}},
		{"deleteBarcode", func() (any, error) { return c.Barcodes.Delete(ctx, "b1") },
			func(t *testing.T, result any, req recorded) {
				if d := result.(*Deleted); d.ID == "" {
					t.Errorf("deleted = %+v", d)
				}
			}},
		{"getSavedBarcodeImage", func() (any, error) {
			return c.Barcodes.Image(ctx, "b1", &BarcodeImageParams{Type: BarcodePDF, Scale: 4})
		}, func(t *testing.T, result any, req recorded) {
			if image := result.(*Image); image.ContentType != "application/pdf" {
				t.Errorf("content type = %s", image.ContentType)
			}
			wantQuery(t, req, "type=pdf&scale=4")
		}},
		{"createArt", func() (any, error) {
			return c.Art.Create(ctx, ArtParams{Text: "https://example.com", Prompt: "a lighthouse at dusk", Visibility: Ptr(0), Seed: Ptr(int64(4294967295))})
		}, func(t *testing.T, result any, req recorded) {
			if art := result.(*ArtResult); !strings.HasPrefix(art.Data.ImageURL, "data:image/png") || art.Data.Width == 0 {
				t.Errorf("art = %+v", art.Data)
			}
			wantJSON(t, req.body, `{"text":"https://example.com","prompt":"a lighthouse at dusk","visibility":0,"seed":4294967295}`)
		}},
		{"createArt", func() (any, error) { return c.Art.CreatePNG(ctx, ArtParams{Code: "c1", Mode: "scene"}) },
			func(t *testing.T, result any, req recorded) {
				if image := result.(*Image); image.ContentType != "image/png" {
					t.Errorf("content type = %s", image.ContentType)
				}
				wantQuery(t, req, "format=png")
			}},
	}
	for _, tc := range cases {
		t.Run(tc.op, func(t *testing.T) {
			before := len(m.received())
			result, err := tc.call()
			if err != nil {
				t.Fatal(err)
			}
			requests := m.received()
			if len(requests) != before+1 {
				t.Fatalf("%d requests, want 1", len(requests)-before)
			}
			req := requests[len(requests)-1]
			if req.op != tc.op {
				t.Fatalf("called %s, want %s", req.op, tc.op)
			}
			tc.check(t, result, req)
		})
	}

	called := map[string]bool{}
	for _, req := range m.received() {
		called[req.op] = true
	}
	for _, op := range m.spec.ops {
		if !called[op.id] {
			t.Errorf("no test calls %s (%s %s)", op.id, op.method, op.path)
		}
	}
	if len(m.spec.ops) != 36 {
		t.Errorf("the document has %d operations; this client was written for 36", len(m.spec.ops))
	}
}

// The document's own request examples pass the mock's check, and so does
// what the client sends for them: a check that refused them would be wrong.
func TestRequestExamplesPassTheCheck(t *testing.T) {
	spec := loadSpec(t)
	paths := spec.doc["paths"].(map[string]any)
	checked := 0
	for _, op := range spec.ops {
		raw := paths[op.path].(map[string]any)[strings.ToLower(op.method)].(map[string]any)
		body, ok := raw["requestBody"].(map[string]any)
		if !ok {
			continue
		}
		media := body["content"].(map[string]any)["application/json"].(map[string]any)
		examples := map[string]any{}
		if example, ok := media["example"]; ok {
			examples["example"] = map[string]any{"value": example}
		}
		for name, example := range asMap(media["examples"]) {
			examples[name] = example
		}
		for name, example := range examples {
			value := example.(map[string]any)["value"]
			if problems := spec.validate(op.body, value, "body"); len(problems) > 0 {
				t.Errorf("%s example %s: %v", op.id, name, problems)
			}
			checked++
		}
	}
	if checked == 0 {
		t.Fatal("no request examples checked")
	}
}

// Requests the API would refuse fail the mock's check.
func TestTheCheckRefuses(t *testing.T) {
	spec := loadSpec(t)
	cases := []struct {
		op   string
		body string
	}{
		{"createCodes", `{}`},                               // no destinationUrl
		{"createCodes", `{"destinationUrl":"x","title":7}`}, // a title that isn't a string
		{"createCodes", `[]`},                               // an empty batch
		{"createHook", `{"events":["scan.deleted"]}`},       // an unknown event
		{"createBarcode", `{"format":"ean13","value":"1","options":{"rotation":45}}`},
		{"createConversion", `{"sid":"s","currency":"eur"}`},             // a lower-case currency
		{"createArt", `{"text":"x","visibility":101}`},                   // above the maximum
		{"addCodeAlias", `{"path":"` + strings.Repeat("a", 2049) + `"}`}, // too long
		{"updateCode", `{"style":{"fgColor":{"type":"linear","stops":[]}}}`},
	}
	for _, tc := range cases {
		var value any
		if err := decodeJSON([]byte(tc.body), &value); err != nil {
			t.Fatal(err)
		}
		if problems := spec.validate(spec.op(tc.op).body, value, "body"); len(problems) == 0 {
			t.Errorf("%s accepted %s", tc.op, tc.body)
		}
	}
	if problems := spec.validate(map[string]any{"uniqueItems": true}, []any{}, "x"); len(problems) == 0 {
		t.Error("an unknown keyword passed the check")
	}
}

func asMap(v any) map[string]any {
	m, _ := v.(map[string]any)
	return m
}

func wantQuery(t *testing.T, req recorded, want string) {
	t.Helper()
	expected, err := url.ParseQuery(want)
	if err != nil {
		t.Fatal(err)
	}
	if req.query.Encode() != expected.Encode() {
		t.Errorf("query = %s, want %s", req.query.Encode(), expected.Encode())
	}
}

func wantPath(t *testing.T, req recorded, want string) {
	t.Helper()
	if req.path != want {
		t.Errorf("path = %s, want %s", req.path, want)
	}
}

func wantJSON(t *testing.T, got []byte, want string) {
	t.Helper()
	var g, w any
	if err := json.Unmarshal(got, &g); err != nil {
		t.Fatalf("body %s: %v", got, err)
	}
	if err := json.Unmarshal([]byte(want), &w); err != nil {
		t.Fatal(err)
	}
	gj, _ := json.Marshal(g)
	wj, _ := json.Marshal(w)
	if string(gj) != string(wj) {
		t.Errorf("body = %s, want %s", gj, wj)
	}
}

func isUUID(s string) bool {
	if len(s) != 36 || s[14] != '4' {
		return false
	}
	for i, r := range s {
		switch i {
		case 8, 13, 18, 23:
			if r != '-' {
				return false
			}
		default:
			if !strings.ContainsRune("0123456789abcdef", r) {
				return false
			}
		}
	}
	return true
}
