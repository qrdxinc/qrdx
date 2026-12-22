package qrdx

import (
	"context"
	"encoding/json"
	"fmt"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"
)

// schemaOf returns a schema of the document by JSON pointer-ish path:
// "#/components/schemas/Code", or an operation's body or answer.
func schemaOf(spec *openAPI, ref string) any {
	return spec.resolve(map[string]any{"$ref": ref})
}

func bodySchema(spec *openAPI, op string) any { return spec.op(op).body }

func answerSchema(spec *openAPI, op string, status int) any {
	content := spec.op(op).responses[status]["content"].(map[string]any)
	return content["application/json"].(map[string]any)["schema"]
}

// Every property of each schema has a field in its Go type, and every
// field of the Go type is a property of its schema, all the way down.
func TestTypesCoverTheSchemas(t *testing.T) {
	spec := loadSpec(t)
	data := func(op string, status int) any {
		return spec.resolve(answerSchema(spec, op, status)).(map[string]any)["properties"].(map[string]any)["data"]
	}
	cases := []struct {
		name   string
		schema any
		typ    any
	}{
		{"Code", schemaOf(spec, "#/components/schemas/Code"), Code{}},
		{"CodeSummary", schemaOf(spec, "#/components/schemas/CodeSummary"), CodeSummary{}},
		{"CodeInput", schemaOf(spec, "#/components/schemas/CodeInput"), CodeInput{}},
		{"CodeUpdate", schemaOf(spec, "#/components/schemas/CodeUpdate"), CodeUpdate{}},
		{"Style", schemaOf(spec, "#/components/schemas/Style"), Style{}},
		{"Barcode", schemaOf(spec, "#/components/schemas/Barcode"), Barcode{}},
		{"Hook", schemaOf(spec, "#/components/schemas/Hook"), Hook{}},
		{"PathAlias", schemaOf(spec, "#/components/schemas/PathAlias"), PathAlias{}},
		{"Profile", schemaOf(spec, "#/components/schemas/Profile"), Profile{}},
		{"Theme", schemaOf(spec, "#/components/schemas/Theme"), Theme{}},
		{"BrandKit", schemaOf(spec, "#/components/schemas/BrandKit"), BrandKit{}},
		{"WebhookEvent", schemaOf(spec, "#/components/schemas/WebhookEvent"), WebhookEvent{}},
		{"CommunityItem", schemaOf(spec, "#/components/schemas/CommunityItem"), CommunityItem{}},
		{"CommunityItemDetail", schemaOf(spec, "#/components/schemas/CommunityItemDetail"), CommunityItemDetail{}},
		{"ScanAnalytics", schemaOf(spec, "#/components/schemas/ScanAnalytics"), ScanAnalytics{}},
		{"HealthReport", schemaOf(spec, "#/components/schemas/HealthReport"), HealthReport{}},
		{"HealthIssue", schemaOf(spec, "#/components/schemas/HealthIssue"), HealthIssue{}},
		{"ArtImage", schemaOf(spec, "#/components/schemas/AIArtImage"), ArtImage{}},
		{"ArtCredits", schemaOf(spec, "#/components/schemas/AIArtCredits"), ArtCredits{}},
		{"GradientStop", schemaOf(spec, "#/components/schemas/GradientStop"), GradientStop{}},
		{"SolidColor", schemaOf(spec, "#/components/schemas/SolidColor"), solidJSON{}},
		{"LinearGradient", schemaOf(spec, "#/components/schemas/LinearGradient"), gradientJSON{}},
		{"AngularGradient", schemaOf(spec, "#/components/schemas/AngularGradient"), gradientJSON{}},
		{"PalettePaint", schemaOf(spec, "#/components/schemas/PalettePaint"), paletteJSON{}},
		{"image paint", imagePaintSchema(spec), imageJSON{}},
		{"EyeColors", schemaOf(spec, "#/components/schemas/EyeColors"), EyeColors{}},
		{"deleted barcode", data("deleteBarcode", 200), Deleted{}},
		{"conversion", answerSchema(spec, "createConversion", 200), Conversion{}},
		{"created hook", answerSchema(spec, "createHook", 201), CreatedHook{}},
		{"art", answerSchema(spec, "createArt", 200), ArtResult{}},
		{"conversion body", bodySchema(spec, "createConversion"), ConversionParams{}},
		{"barcode body", bodySchema(spec, "createBarcode"), BarcodeInput{}},
		{"barcode update", bodySchema(spec, "updateBarcode"), BarcodeUpdate{}},
		{"art body", bodySchema(spec, "createArt"), ArtParams{}},
	}
	// Differences on purpose
	allowed := map[string]string{
		"Style.logoIcon":   "codes (CodeInput, CodeUpdate) and community items add it to Style",
		"Style.logoFileId": "codes (CodeInput, CodeUpdate) add it to Style",
		"Silhouette.type":  "Silhouette.MarshalJSON writes it",
		"art body.picture": "undocumented in openapi.json (no description); Python leaves it out too",
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			for _, problem := range compareShape(spec, tc.schema, reflect.TypeOf(tc.typ), tc.name, allowed) {
				t.Error(problem)
			}
		})
	}
}

func imagePaintSchema(spec *openAPI) any {
	for _, option := range schemaOf(spec, "#/components/schemas/ColorConfig").(map[string]any)["anyOf"].([]any) {
		object, _ := spec.resolve(option).(map[string]any)
		if properties, ok := object["properties"].(map[string]any); ok {
			if kind, ok := properties["type"].(map[string]any); ok && kind["const"] == "image" {
				return object
			}
		}
	}
	panic("no image paint in ColorConfig")
}

// objectProperties returns the properties of an object schema, merging
// allOf parts and the object options of anyOf and oneOf.
func objectProperties(spec *openAPI, schema any) (map[string]any, bool) {
	m, ok := spec.resolve(schema).(map[string]any)
	if !ok {
		return nil, false
	}
	properties := map[string]any{}
	found := false
	if own, ok := m["properties"].(map[string]any); ok {
		found = true
		for name, sub := range own {
			properties[name] = sub
		}
	}
	for _, key := range []string{"allOf", "anyOf", "oneOf"} {
		for _, part := range asList(m[key]) {
			if more, ok := objectProperties(spec, part); ok {
				found = true
				for name, sub := range more {
					if _, ok := properties[name]; !ok {
						properties[name] = sub
					}
				}
			}
		}
	}
	return properties, found
}

// itemsOf is an array schema's items, through anyOf and $ref.
func itemsOf(spec *openAPI, schema any) any {
	m, _ := spec.resolve(schema).(map[string]any)
	if items, ok := m["items"]; ok {
		return items
	}
	for _, option := range asList(m["anyOf"]) {
		if items := itemsOf(spec, option); items != nil {
			return items
		}
	}
	return nil
}

var (
	timeType  = reflect.TypeFor[time.Time]()
	rawType   = reflect.TypeFor[json.RawMessage]()
	paintType = reflect.TypeFor[Paint]()
)

// jsonFields are a struct's fields by JSON name, embedded structs included.
func jsonFields(typ reflect.Type) map[string]reflect.Type {
	fields := map[string]reflect.Type{}
	for i := range typ.NumField() {
		field := typ.Field(i)
		tag := field.Tag.Get("json")
		if tag == "-" || !field.IsExported() {
			continue
		}
		name, _, _ := strings.Cut(tag, ",")
		if field.Anonymous && name == "" {
			for inner, innerType := range jsonFields(field.Type) {
				fields[inner] = innerType
			}
			continue
		}
		if name == "" {
			name = field.Name
		}
		fields[name] = field.Type
	}
	return fields
}

func compareShape(spec *openAPI, schema any, typ reflect.Type, at string, allowed map[string]string) []string {
	for typ.Kind() == reflect.Pointer {
		typ = typ.Elem()
	}
	switch {
	case typ == timeType, typ == rawType, typ == paintType, strings.HasPrefix(typ.Name(), "Nullable["):
		return nil
	case typ.Kind() == reflect.Slice:
		if items := itemsOf(spec, schema); items != nil {
			return compareShape(spec, items, typ.Elem(), at+"[]", allowed)
		}
		return nil
	case typ.Kind() != reflect.Struct:
		return nil
	}
	properties, ok := objectProperties(spec, schema)
	if !ok {
		return []string{fmt.Sprintf("%s: Go has a struct (%s) where the schema has no object", at, typ)}
	}
	fields := jsonFields(typ)
	var problems []string
	for _, name := range sortedKeys(properties) {
		path := at + "." + name
		fieldType, ok := fields[name]
		if !ok {
			if _, ok := allowed[typeName(typ)+"."+name]; !ok && allowed[path] == "" {
				problems = append(problems, fmt.Sprintf("%s: %s has no field for it", path, typ))
			}
			continue
		}
		problems = append(problems, compareShape(spec, properties[name], fieldType, path, allowed)...)
	}
	for _, name := range sortedKeys(fields) {
		if _, ok := properties[name]; !ok {
			if _, ok := allowed[typeName(typ)+"."+name]; !ok {
				problems = append(problems, fmt.Sprintf("%s.%s: %s has the field and the schema doesn't", at, name, typ))
			}
		}
	}
	return problems
}

func typeName(typ reflect.Type) string { return typ.Name() }

// Each JSON answer in the document, read into its Go type and written
// again, keeps every value it had.
func TestExamplesRoundTrip(t *testing.T) {
	spec := loadSpec(t)
	readers := map[string]func(any) (any, error){
		"listCommunityItems": dataList[CommunityItem],
		"getCommunityItem":   data[CommunityItemDetail],
		"listCodes":          dataList[Code],
		"createCodes":        dataCodes,
		"getCode":            data[Code],
		"updateCode":         data[Code],
		"deleteCode":         data[Deleted],
		"getCodeScans":       data[ScanAnalytics],
		"getCodeHealth":      data[HealthReport],
		"listCodeAliases":    data[[]PathAlias],
		"addCodeAlias":       data[PathAlias],
		"deleteCodeAlias":    data[Deleted],
		"createConversion":   whole[Conversion],
		"listHooks":          data[[]Hook],
		"createHook":         whole[CreatedHook],
		"getHook":            data[Hook],
		"getHookSamples":     whole[[]WebhookEvent],
		"getTriggerSamples":  whole[[]WebhookEvent],
		"subscribeTrigger":   whole[CreatedHook],
		"runAction":          data[map[string]any],
		"getProfile":         data[Profile],
		"listThemes":         data[[]Theme],
		"getTheme":           data[Theme],
		"getBrandKit":        data[BrandKit],
		"listBarcodes":       dataList[Barcode],
		"createBarcode":      data[Barcode],
		"getBarcode":         data[Barcode],
		"updateBarcode":      data[Barcode],
		"deleteBarcode":      data[Deleted],
		"createArt":          whole[ArtResult],
	}
	checked := 0
	for _, op := range spec.ops {
		for _, status := range []int{200, 201} {
			content, _ := op.responses[status]["content"].(map[string]any)
			media, ok := content["application/json"].(map[string]any)
			if !ok {
				continue
			}
			read, ok := readers[op.id]
			if !ok {
				t.Errorf("%s answers JSON and the test has no Go type for it", op.id)
				continue
			}
			examples := asMap(media["examples"])
			if example, ok := media["example"]; ok {
				examples = map[string]any{"example": map[string]any{"value": example}}
			}
			for _, name := range sortedKeys(examples) {
				example := examples[name].(map[string]any)["value"]
				read := read
				if op.id == "createCodes" && strings.HasSuffix(name, "Minimal") {
					read = dataCodeSummaries
				}
				want, err := read(example)
				if err != nil {
					t.Errorf("%s %d %s: %v", op.id, status, name, err)
					continue
				}
				for _, problem := range sameJSON(subject(example, op.id), want, op.id) {
					t.Errorf("%s %d example %s: %s", op.id, status, name, problem)
				}
				checked++
			}
		}
	}
	if checked < 25 {
		t.Errorf("only %d examples checked", checked)
	}
}

// subject is the part of an answer the Go type reads.
func subject(example any, op string) any {
	switch op {
	case "createConversion", "createHook", "getHookSamples", "getTriggerSamples", "subscribeTrigger", "createArt":
		return example
	}
	return example.(map[string]any)["data"]
}

// readAs reads v (decoded JSON) into T and writes it again as decoded JSON.
func readAs[T any](v any) (any, error) {
	encoded, err := json.Marshal(v)
	if err != nil {
		return nil, err
	}
	var typed T
	if err := json.Unmarshal(encoded, &typed); err != nil {
		return nil, err
	}
	again, err := json.Marshal(typed)
	if err != nil {
		return nil, err
	}
	var out any
	return out, decodeJSON(again, &out)
}

func data[T any](example any) (any, error) { return readAs[T](example.(map[string]any)["data"]) }

func whole[T any](example any) (any, error) { return readAs[T](example) }

func dataList[T any](example any) (any, error) { return data[[]T](example) }

// dataCodeSummaries reads a Prefer: return=minimal answer.
func dataCodeSummaries(example any) (any, error) {
	if _, ok := example.(map[string]any)["data"].([]any); ok {
		return data[[]CodeSummary](example)
	}
	return data[CodeSummary](example)
}

func dataCodes(example any) (any, error) {
	if _, ok := example.(map[string]any)["data"].([]any); ok {
		return data[[]Code](example)
	}
	return data[Code](example)
}

// sameJSON lists where got differs from want, treating a key one side
// leaves out as equal to an empty value on the other, and equal instants as
// equal date-times.
func sameJSON(want, got any, at string) []string {
	if isEmpty(want) && isEmpty(got) {
		return nil
	}
	switch w := want.(type) {
	case map[string]any:
		g, ok := got.(map[string]any)
		if !ok {
			return []string{fmt.Sprintf("%s: %s became %s", at, show(want), show(got))}
		}
		var problems []string
		keys := append(sortedKeys(w), sortedKeys(g)...)
		slices.Sort(keys)
		for _, key := range slices.Compact(keys) {
			problems = append(problems, sameJSON(w[key], g[key], at+"."+key)...)
		}
		return problems
	case []any:
		g, ok := got.([]any)
		if !ok || len(g) != len(w) {
			return []string{fmt.Sprintf("%s: %s became %s", at, show(want), show(got))}
		}
		var problems []string
		for i := range w {
			problems = append(problems, sameJSON(w[i], g[i], fmt.Sprintf("%s[%d]", at, i))...)
		}
		return problems
	case string:
		if g, ok := got.(string); ok && (g == w || sameInstant(w, g)) {
			return nil
		}
	case json.Number:
		if g, ok := got.(json.Number); ok && toFloat(g) == toFloat(w) {
			return nil
		}
	default:
		if jsonEqual(want, got) {
			return nil
		}
	}
	return []string{fmt.Sprintf("%s: %s became %s", at, show(want), show(got))}
}

func isEmpty(v any) bool {
	switch x := v.(type) {
	case nil:
		return true
	case string:
		return x == ""
	case bool:
		return !x
	case json.Number:
		return toFloat(x) == 0
	case []any:
		return len(x) == 0
	case map[string]any:
		return len(x) == 0
	}
	return false
}

func sameInstant(a, b string) bool {
	x, errX := time.Parse(time.RFC3339Nano, a)
	y, errY := time.Parse(time.RFC3339Nano, b)
	return errX == nil && errY == nil && x.Equal(y)
}

// The Go constants list every value of their enums in the document.
func TestConstantsMatchTheEnums(t *testing.T) {
	spec := loadSpec(t)
	param := func(op, name string) []any {
		for _, p := range spec.op(op).params {
			if p["name"] == name {
				return spec.resolve(p["schema"]).(map[string]any)["enum"].([]any)
			}
		}
		panic("no parameter " + name)
	}
	property := func(ref, name string) []any {
		schema := schemaOf(spec, ref).(map[string]any)["properties"].(map[string]any)[name]
		resolved := spec.resolve(schema).(map[string]any)
		if items, ok := resolved["items"]; ok {
			resolved = spec.resolve(items).(map[string]any)
		}
		return resolved["enum"].([]any)
	}
	cases := []struct {
		name     string
		enum     []any
		goValues []string
	}{
		{"ImageFormat", param("getQrImage", "format"), strs(FormatSVG, FormatPNG, FormatWebP, FormatBMP, FormatICO, FormatGIF, FormatTIFF, FormatTIFFCMYK, FormatEPS)},
		{"BarcodeFormat", property("#/components/schemas/Barcode", "format"), strs(BarcodeEAN13, BarcodeEAN8, BarcodeUPCA, BarcodeUPCE, BarcodeISBN, BarcodeISSN, BarcodeISMN, BarcodeCode128, BarcodeCode39, BarcodeCode93, BarcodeCodabar, BarcodeITF14, BarcodeGS1128, BarcodeGS1DataBar, BarcodeGS1DataBarExpanded, BarcodeIntelligentMail, BarcodeDataMatrix, BarcodePDF417, BarcodeAztec, BarcodeMicroQR, BarcodeRMQR, BarcodeMaxiCode, BarcodeDotCode)},
		{"BarcodeImageType", param("getBarcodeImage", "type"), strs(BarcodePNG, BarcodeJPG, BarcodeWebP, BarcodeAVIF, BarcodeBMP, BarcodeSVG, BarcodePDF, BarcodeEPS)},
		{"HookEvent", property("#/components/schemas/Hook", "events"), strs(EventScanCreated, EventScanMilestone, EventCodeCreated, EventCodeUpdated, EventFormSubmitted)},
		{"ScanRange", param("getCodeScans", "range"), strs(Range7Days, Range30Days, Range90Days, Range6Months, Range365Days, Range3Years, RangeAll)},
		{"HealthIssueType", param("getCodeHealth", "type"), strs(HealthDestination, HealthDomain, HealthPage, HealthSchedule, HealthScanLimit, HealthTraffic)},
		{"HealthIssue.type", property("#/components/schemas/HealthIssue", "type"), strs(HealthDestination, HealthDomain, HealthPage, HealthSchedule, HealthScanLimit, HealthTraffic)},
		{"HealthSeverity", param("getCodeHealth", "severity"), strs(SeverityCritical, SeverityWarning, SeverityReview)},
		{"HealthIssue.severity", property("#/components/schemas/HealthIssue", "severity"), strs(SeverityCritical, SeverityWarning, SeverityReview)},
		{"CommunityItemType", param("listCommunityItems", "type"), strs(CommunityFrame, CommunityTheme, CommunityCollection, CommunityPageTemplate, CommunityKit)},
	}
	for _, tc := range cases {
		var enum []string
		for _, v := range tc.enum {
			enum = append(enum, v.(string))
		}
		slices.Sort(enum)
		slices.Sort(tc.goValues)
		if !slices.Equal(enum, tc.goValues) {
			t.Errorf("%s: the document has %v, Go has %v", tc.name, enum, tc.goValues)
		}
	}
}

func strs[T ~string](values ...T) []string {
	out := make([]string, len(values))
	for i, v := range values {
		out[i] = string(v)
	}
	return out
}

// Paints read from JSON come back as their Go types and are written back
// as they came.
func TestPaints(t *testing.T) {
	cases := []struct {
		json string
		want Paint
	}{
		{`"#0f172a"`, Color("#0f172a")},
		{`{"type":"solid","color":"#ef4444"}`, SolidColor{"#ef4444"}},
		{`{"type":"linear","stops":[{"color":"#000","offset":0},{"color":"#fff","offset":100}],"angle":45}`, LinearGradient{[]GradientStop{{"#000", 0}, {"#fff", 100}}, Ptr(45.0)}},
		{`{"type":"radial","stops":[{"color":"#000","offset":0},{"color":"#fff","offset":100}]}`, RadialGradient{[]GradientStop{{"#000", 0}, {"#fff", 100}}}},
		{`{"type":"angular","stops":[{"color":"#000","offset":0},{"color":"#fff","offset":100}]}`, AngularGradient{[]GradientStop{{"#000", 0}, {"#fff", 100}}, nil}},
		{`{"type":"image","src":"data:image/png;base64,AA==","fit":"tile","opacity":0.5}`, ImagePaint{Src: "data:image/png;base64,AA==", Fit: "tile", Opacity: Ptr(0.5)}},
		{`{"type":"palette","colors":["#000","#fff"],"mode":"rows","seed":0}`, PalettePaint{[]string{"#000", "#fff"}, "rows", Ptr(0)}},
		{`{"type":"mesh","points":[1,2]}`, UnknownPaint{"mesh", json.RawMessage(`{"type":"mesh","points":[1,2]}`)}},
	}
	for _, tc := range cases {
		var style Style
		if err := json.Unmarshal([]byte(`{"fgColor":`+tc.json+`,"eyeColors":{"topLeft":{"inner":`+tc.json+`}}}`), &style); err != nil {
			t.Fatalf("%s: %v", tc.json, err)
		}
		if !reflect.DeepEqual(style.FgColor, tc.want) || !reflect.DeepEqual(style.EyeColors.TopLeft.Inner, tc.want) {
			t.Errorf("%s read as %#v", tc.json, style.FgColor)
		}
		again, err := json.Marshal(style.FgColor)
		if err != nil {
			t.Fatal(err)
		}
		wantJSON(t, again, tc.json)
	}
	var style Style
	if err := json.Unmarshal([]byte(`{"fgColor":7}`), &style); err == nil {
		t.Error("a number read as a paint")
	}
}

func TestNullable(t *testing.T) {
	type update struct {
		Title Nullable[string] `json:"title,omitzero"`
	}
	for _, tc := range []struct {
		value update
		want  string
	}{
		{update{}, `{}`},
		{update{Set("Menu")}, `{"title":"Menu"}`},
		{update{Set("")}, `{"title":""}`},
		{update{Clear[string]()}, `{"title":null}`},
	} {
		got, err := json.Marshal(tc.value)
		if err != nil || string(got) != tc.want {
			t.Errorf("%+v = %s %v, want %s", tc.value, got, err, tc.want)
		}
		var back update
		if err := json.Unmarshal(got, &back); err != nil || back != tc.value {
			t.Errorf("%s read back as %+v %v", got, back, err)
		}
	}
	if v, ok := Set(3).Get(); !ok || v != 3 {
		t.Error("Get")
	}
}

// The two checks above find what they look for.
func TestTheShapeChecksFindGaps(t *testing.T) {
	spec := loadSpec(t)
	type profile struct {
		ID    string `json:"id"`
		Extra string `json:"extra"`
	}
	problems := compareShape(spec, schemaOf(spec, "#/components/schemas/Profile"), reflect.TypeOf(profile{}), "Profile", nil)
	if len(problems) != 4 { // name, email and image missing; extra not in the schema
		t.Errorf("problems = %q", problems)
	}
	type code struct {
		ID     string `json:"id"`
		Domain *struct {
			ID string `json:"id"`
		} `json:"domain"`
	}
	problems = compareShape(spec, schemaOf(spec, "#/components/schemas/Code"), reflect.TypeOf(code{}), "Code", nil)
	if !slices.ContainsFunc(problems, func(p string) bool { return strings.HasPrefix(p, "Code.domain.hostname:") }) {
		t.Errorf("a nested gap wasn't found: %q", problems)
	}
	want := map[string]any{"a": json.Number("1"), "b": "x", "c": nil}
	if problems := sameJSON(want, map[string]any{"a": json.Number("1")}, "v"); len(problems) != 1 {
		t.Errorf("a dropped value: %q", problems)
	}
	if problems := sameJSON(want, map[string]any{"a": json.Number("1"), "b": "x"}, "v"); len(problems) != 0 {
		t.Errorf("a dropped null: %q", problems)
	}
}

// A style with every field set is valid JSON for a code's style.
func TestFullStyleIsValid(t *testing.T) {
	spec := loadSpec(t)
	stops := []GradientStop{{"#1d4ed8", 0}, {"#9333ea", 100}}
	style := Style{
		Size:                Ptr(512.0),
		BgColor:             ImagePaint{Src: "data:image/png;base64,AAAA", Fit: "contain", Scale: Ptr(1.5), Position: "top-left", Opacity: Ptr(0.8), Underlay: "#ffffff"},
		FgColor:             PalettePaint{Colors: []string{"#000000", "#334155"}, Mode: "tones", Seed: Ptr(42)},
		EyeColor:            RadialGradient{stops},
		DotColor:            AngularGradient{stops, Ptr(90.0)},
		EyeColors:           &EyeColors{TopLeft: &EyePaints{Outer: Color("#ef4444"), Inner: SolidColor{"#111827"}}, TopRight: &EyePaints{Outer: LinearGradient{stops, nil}}, BottomLeft: &EyePaints{Inner: Color("#000")}},
		EyeGradient:         "corner",
		BodyPattern:         "liquid",
		CornerEyePattern:    "squircle",
		CornerEyeDotPattern: "flower",
		EyeShapes:           &EyeShapes{TopLeft: &EyeShape{Outer: "leaf", Inner: "leaf"}, BottomLeft: &EyeShape{Outer: "circle"}},
		ModuleScale:         Ptr(0.9),
		Level:               "H",
		AutoLevel:           Ptr(true),
		Margin:              Ptr(0.0),
		Frame:               &Frame{Style: "banner-bottom", Text: Ptr(""), Color: "#111827", TextColor: "#ffffff", SecondaryText: Ptr("Menu"), SecondaryColor: "#f59e0b", FontScale: Ptr(1.2)},
		Shape:               "circle",
		Silhouette:          &Silhouette{Width: 8, Height: 8, Cells: strings.Repeat("1", 64)},
		BgRadius:            Ptr(0.25),
		Backdrop:            "#f1f5f9",
		Halo:                &Halo{Color: "#ffffff", Width: Ptr(0.2)},
		Shadow:              &Shadow{Color: "#000000", Opacity: Ptr(0.3), DX: Ptr(-0.1), DY: Ptr(0.1)},
		Finish:              "gloss",
		Art:                 &StyleArt{Mode: "halftone", Image: ArtBitmap{Width: 2, Height: 2, Data: "AAAA"}, Intensity: Ptr(0.5), Variant: "mono", MatchEyes: Ptr(false)},
		ShowLogo:            Ptr(true),
		CustomLogo:          "data:image/png;base64,AAAA",
		LogoOptions:         &LogoOptions{Size: Ptr(0.2), Padding: Ptr(1.0), X: Ptr(0.5), Y: Ptr(0.5), Shape: "rounded", Plate: "#ffffff"},
		LogoIcon:            "github:white",
		LogoFileID:          "abcdefghijklmnopqrstuvwx",
	}
	encoded, err := marshal(style)
	if err != nil {
		t.Fatal(err)
	}
	var value any
	if err := decodeJSON(encoded, &value); err != nil {
		t.Fatal(err)
	}
	codeStyle := schemaOf(spec, "#/components/schemas/CodeInput").(map[string]any)["properties"].(map[string]any)["style"]
	if problems := spec.validate(codeStyle, value, "style"); len(problems) > 0 {
		t.Errorf("%s\n%s", encoded, strings.Join(problems, "\n"))
	}
	if !strings.Contains(string(encoded), `"silhouette":{"type":"silhouette"`) || !strings.Contains(string(encoded), `"text":""`) {
		t.Errorf("silhouette or empty frame text missing: %s", encoded)
	}
	var back Style
	if err := json.Unmarshal(encoded, &back); err != nil {
		t.Fatal(err)
	}
	again, _ := marshal(back)
	if string(again) != string(encoded) {
		t.Errorf("read back and written again:\n%s\nwant\n%s", again, encoded)
	}

	custom := Style{Frame: &Frame{Style: "custom", Spec: json.RawMessage(`{"kind":"qrdx-frame","version":1}`)}}
	encoded, _ = marshal(custom)
	if !strings.Contains(string(encoded), `"spec":{"kind":"qrdx-frame","version":1}`) {
		t.Errorf("custom frame = %s", encoded)
	}
}

func TestConnectionErrorMessage(t *testing.T) {
	err := &ConnectionError{Method: "GET", URL: "https://api.qrdx.dev/v1/me", Err: context.DeadlineExceeded}
	if got := err.Error(); got != "qrdx: GET https://api.qrdx.dev/v1/me: context deadline exceeded" {
		t.Errorf("Error() = %q", got)
	}
}

// A Prefer: return=minimal answer is exactly a CodeSummary: decoding the
// document's example with unknown fields refused reads every key, and the
// summary has the 9 fields the server writes, no more.
func TestMinimalAnswerIsACodeSummary(t *testing.T) {
	spec := loadSpec(t)
	media := spec.op("createCodes").responses[201]["content"].(map[string]any)["application/json"].(map[string]any)
	example := asMap(media["examples"])["severalMinimal"].(map[string]any)["value"].(map[string]any)
	items := example["data"].([]any)
	encoded, err := json.Marshal(items)
	if err != nil {
		t.Fatal(err)
	}
	decoder := json.NewDecoder(strings.NewReader(string(encoded)))
	decoder.DisallowUnknownFields()
	var summaries []CodeSummary
	if err := decoder.Decode(&summaries); err != nil {
		t.Fatalf("the minimal example doesn't decode into []CodeSummary: %v", err)
	}
	want := []string{"createdAt", "defaultShortLink", "destinationUrl", "id", "nfcLink", "shortLink", "slug", "status", "title"}
	if got := sortedKeys(items[0].(map[string]any)); !slices.Equal(got, want) {
		t.Errorf("the example's fields = %v, want %v", got, want)
	}
	if got := sortedKeys(jsonFields(reflect.TypeOf(CodeSummary{}))); !slices.Equal(got, want) {
		t.Errorf("CodeSummary's fields = %v, want %v", got, want)
	}
	s := summaries[0]
	if s.ID == "" || s.Slug == "" || s.ShortLink == "" || s.NFCLink == "" || s.DestinationURL == "" || s.Status == "" || s.CreatedAt.IsZero() {
		t.Errorf("summary = %+v", s)
	}
}
