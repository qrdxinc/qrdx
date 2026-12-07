package qrdx

// A mock of the QRdx API built from its OpenAPI document
// (apps/app/public/openapi.json): it answers each operation with the
// document's examples and checks every request against the document's
// schemas, so a request the real API would refuse fails the test.
//
// The schema check is written here rather than taken from a JSON Schema
// library: the document uses two dozen keywords, the check below knows each
// of them, and it fails on any keyword it doesn't know, so it can't pass a
// request by skipping a rule it doesn't understand.

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/http/httptest"
	"net/mail"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
	"unicode/utf8"
)

const specPath = "../../apps/app/public/openapi.json"

// openAPI is the parsed document.
type openAPI struct {
	doc      map[string]any
	ops      []*operation
	patterns sync.Map // pattern → *regexp.Regexp
}

type operation struct {
	id     string
	method string
	path   string // "/codes/{id}"
	match  *regexp.Regexp
	params []map[string]any
	body   any // the application/json request schema
	// responses by status, each resolved
	responses map[int]map[string]any
	// "required", "optional" or "none", from the operation's security
	auth string
}

var (
	loadOnce sync.Once
	loaded   *openAPI
	loadErr  error
)

// loadSpec reads the document once. Outside this repository (in the module
// cache) it isn't there, and the tests that need it are skipped, except in
// CI, where that is an error.
func loadSpec(t testing.TB) *openAPI {
	t.Helper()
	loadOnce.Do(func() { loaded, loadErr = parseSpec(specPath) })
	if loadErr != nil {
		if os.IsNotExist(loadErr) && os.Getenv("CI") == "" {
			t.Skipf("no %s: these tests run inside the qrdx repository", specPath)
		}
		t.Fatalf("loading the OpenAPI document: %v", loadErr)
	}
	return loaded
}

func parseSpec(path string) (*openAPI, error) {
	data, err := os.ReadFile(filepath.FromSlash(path))
	if err != nil {
		return nil, err
	}
	s := &openAPI{}
	if err := decodeJSON(data, &s.doc); err != nil {
		return nil, err
	}
	paths := s.doc["paths"].(map[string]any)
	for _, p := range sortedKeys(paths) {
		for _, method := range sortedKeys(paths[p].(map[string]any)) {
			raw, ok := paths[p].(map[string]any)[method].(map[string]any)
			if !ok || raw["operationId"] == nil {
				continue
			}
			op := &operation{
				id:        raw["operationId"].(string),
				method:    strings.ToUpper(method),
				path:      p,
				match:     regexp.MustCompile("^" + regexp.MustCompile(`\\\{[^}]+\\\}`).ReplaceAllString(regexp.QuoteMeta(p), "[^/]+") + "$"),
				responses: map[int]map[string]any{},
				auth:      "required",
			}
			for _, param := range asList(raw["parameters"]) {
				op.params = append(op.params, s.resolve(param).(map[string]any))
			}
			if body, ok := raw["requestBody"].(map[string]any); ok {
				op.body = body["content"].(map[string]any)["application/json"].(map[string]any)["schema"]
			}
			for status, r := range raw["responses"].(map[string]any) {
				code, _ := strconv.Atoi(status)
				op.responses[code] = s.resolve(r).(map[string]any)
			}
			if security, ok := raw["security"].([]any); ok {
				switch {
				case len(security) == 0:
					op.auth = "none"
				case slices.ContainsFunc(security, func(entry any) bool { return len(entry.(map[string]any)) == 0 }):
					op.auth = "optional"
				}
			}
			s.ops = append(s.ops, op)
		}
	}
	return s, nil
}

func (s *openAPI) op(id string) *operation {
	for _, op := range s.ops {
		if op.id == id {
			return op
		}
	}
	panic("no operation " + id)
}

// resolve follows a $ref.
func (s *openAPI) resolve(v any) any {
	for {
		m, ok := v.(map[string]any)
		if !ok {
			return v
		}
		ref, ok := m["$ref"].(string)
		if !ok {
			return v
		}
		var target any = s.doc
		for _, part := range strings.Split(strings.TrimPrefix(ref, "#/"), "/") {
			target = target.(map[string]any)[part]
		}
		v = target
	}
}

// Keywords that only describe: they never refuse a value.
var annotations = map[string]bool{
	"description": true, "default": true, "examples": true, "example": true,
	"contentMediaType": true, "title": true, "summary": true, "deprecated": true,
	"readOnly": true, "writeOnly": true,
}

// validate returns what's wrong with value under schema (nothing when it's
// valid). Values are JSON as decodeJSON reads it (numbers as json.Number).
func (s *openAPI) validate(schema, value any, at string) []string {
	if b, ok := schema.(bool); ok {
		if b {
			return nil
		}
		return []string{at + ": no value is allowed here"}
	}
	m, ok := schema.(map[string]any)
	if !ok {
		return []string{fmt.Sprintf("%s: a schema that isn't an object: %v", at, schema)}
	}
	var problems []string
	fail := func(format string, args ...any) {
		problems = append(problems, at+": "+fmt.Sprintf(format, args...))
	}
	for _, key := range sortedKeys(m) {
		rule := m[key]
		switch key {
		case "$ref":
			problems = append(problems, s.validate(s.resolve(m), value, at)...)
		case "type":
			types := []string{}
			if name, ok := rule.(string); ok {
				types = append(types, name)
			} else {
				for _, name := range rule.([]any) {
					types = append(types, name.(string))
				}
			}
			if !slices.ContainsFunc(types, func(name string) bool { return isType(value, name) }) {
				fail("%s isn't of type %v", show(value), types)
			}
		case "enum":
			if !slices.ContainsFunc(rule.([]any), func(allowed any) bool { return jsonEqual(allowed, value) }) {
				fail("%s isn't one of %v", show(value), rule)
			}
		case "const":
			if !jsonEqual(rule, value) {
				fail("%s isn't %v", show(value), rule)
			}
		case "anyOf", "oneOf":
			matches := 0
			var reasons []string
			for _, option := range rule.([]any) {
				if found := s.validate(option, value, at); len(found) == 0 {
					matches++
				} else {
					reasons = append(reasons, strings.Join(found, "; "))
				}
			}
			if matches == 0 {
				fail("%s matches none of %s's options (%s)", show(value), key, strings.Join(reasons, " | "))
			} else if key == "oneOf" && matches > 1 {
				fail("%s matches %d of oneOf's options", show(value), matches)
			}
		case "allOf":
			for _, part := range rule.([]any) {
				problems = append(problems, s.validate(part, value, at)...)
			}
		case "properties":
			object, ok := value.(map[string]any)
			if !ok {
				continue
			}
			for name, sub := range rule.(map[string]any) {
				if v, ok := object[name]; ok {
					problems = append(problems, s.validate(sub, v, at+"."+name)...)
				}
			}
		case "required":
			object, ok := value.(map[string]any)
			if !ok {
				continue
			}
			for _, name := range rule.([]any) {
				if _, ok := object[name.(string)]; !ok {
					fail("%q is required", name)
				}
			}
		case "additionalProperties":
			object, ok := value.(map[string]any)
			if !ok {
				continue
			}
			known, _ := m["properties"].(map[string]any)
			for name, v := range object {
				if _, ok := known[name]; !ok {
					problems = append(problems, s.validate(rule, v, at+"."+name)...)
				}
			}
		case "propertyNames":
			if object, ok := value.(map[string]any); ok {
				for name := range object {
					problems = append(problems, s.validate(rule, name, at+" (key "+name+")")...)
				}
			}
		case "items":
			list, ok := value.([]any)
			if !ok {
				continue
			}
			start := len(asList(m["prefixItems"]))
			for i := start; i < len(list); i++ {
				problems = append(problems, s.validate(rule, list[i], fmt.Sprintf("%s[%d]", at, i))...)
			}
		case "prefixItems":
			list, ok := value.([]any)
			if !ok {
				continue
			}
			for i, sub := range rule.([]any) {
				if i < len(list) {
					problems = append(problems, s.validate(sub, list[i], fmt.Sprintf("%s[%d]", at, i))...)
				}
			}
		case "minItems", "maxItems":
			if list, ok := value.([]any); ok {
				limit := toFloat(rule)
				if (key == "minItems" && float64(len(list)) < limit) || (key == "maxItems" && float64(len(list)) > limit) {
					fail("%d items breaks %s %v", len(list), key, rule)
				}
			}
		case "minLength", "maxLength":
			if text, ok := value.(string); ok {
				n := float64(utf8.RuneCountInString(text))
				limit := toFloat(rule)
				if (key == "minLength" && n < limit) || (key == "maxLength" && n > limit) {
					fail("%d characters breaks %s %v", int(n), key, rule)
				}
			}
		case "pattern":
			if text, ok := value.(string); ok && !s.pattern(rule.(string)).MatchString(text) {
				fail("%q doesn't match %s", text, rule)
			}
		case "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum":
			number, ok := value.(json.Number)
			if !ok {
				continue
			}
			n, limit := toFloat(number), toFloat(rule)
			if (key == "minimum" && n < limit) || (key == "maximum" && n > limit) ||
				(key == "exclusiveMinimum" && n <= limit) || (key == "exclusiveMaximum" && n >= limit) {
				fail("%v breaks %s %v", number, key, rule)
			}
		case "format":
			text, ok := value.(string)
			if !ok {
				continue
			}
			switch rule {
			case "date-time":
				if _, err := time.Parse(time.RFC3339Nano, text); err != nil {
					fail("%q isn't a date-time", text)
				}
			case "uri":
				if u, err := url.Parse(text); err != nil || u.Scheme == "" {
					fail("%q isn't a URI", text)
				}
			case "email":
				if _, err := mail.ParseAddress(text); err != nil {
					fail("%q isn't an email address", text)
				}
			default:
				fail("the check doesn't know the format %q", rule)
			}
		default:
			if !annotations[key] {
				fail("the check doesn't know the keyword %q", key)
			}
		}
	}
	return problems
}

func (s *openAPI) pattern(source string) *regexp.Regexp {
	if re, ok := s.patterns.Load(source); ok {
		return re.(*regexp.Regexp)
	}
	re := regexp.MustCompile(source)
	s.patterns.Store(source, re)
	return re
}

func isType(value any, name string) bool {
	switch name {
	case "null":
		return value == nil
	case "boolean":
		_, ok := value.(bool)
		return ok
	case "string":
		_, ok := value.(string)
		return ok
	case "object":
		_, ok := value.(map[string]any)
		return ok
	case "array":
		_, ok := value.([]any)
		return ok
	case "number":
		_, ok := value.(json.Number)
		return ok
	case "integer":
		number, ok := value.(json.Number)
		if !ok {
			return false
		}
		f, err := number.Float64()
		return err == nil && f == math.Trunc(f)
	}
	return false
}

func jsonEqual(a, b any) bool {
	if x, ok := a.(json.Number); ok {
		if y, ok := b.(json.Number); ok {
			return toFloat(x) == toFloat(y)
		}
		return false
	}
	ja, _ := json.Marshal(a)
	jb, _ := json.Marshal(b)
	return bytes.Equal(ja, jb)
}

func toFloat(v any) float64 {
	switch n := v.(type) {
	case json.Number:
		f, _ := n.Float64()
		return f
	case float64:
		return n
	}
	panic(fmt.Sprintf("not a number: %v", v))
}

func show(v any) string {
	data, _ := json.Marshal(v)
	if len(data) > 80 {
		return string(data[:80]) + "…"
	}
	return string(data)
}

func decodeJSON(data []byte, into any) error {
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.UseNumber()
	return dec.Decode(into)
}

func sortedKeys[V any](m map[string]V) []string {
	keys := make([]string, 0, len(m))
	for key := range m {
		keys = append(keys, key)
	}
	slices.Sort(keys)
	return keys
}

func asList(v any) []any {
	list, _ := v.([]any)
	return list
}

// The mock server

// recorded is a request the mock received.
type recorded struct {
	op     string
	method string
	path   string
	query  url.Values
	header http.Header
	body   []byte
}

// reply is a scripted answer.
type reply struct {
	status int
	header map[string]string
	body   string
	// hangUp closes the connection without answering.
	hangUp bool
	// wait blocks until the request's context ends.
	wait bool
}

type mockAPI struct {
	t      *testing.T
	spec   *openAPI
	server *httptest.Server

	mu       sync.Mutex
	requests []recorded
	queued   map[string][]reply
}

// newMock starts a mock and returns it with a client pointed at it (key
// "qrdx_test_key", no waits between retries).
func newMock(t *testing.T, opts ...Option) (*mockAPI, *Client) {
	t.Helper()
	m := &mockAPI{t: t, spec: loadSpec(t), queued: map[string][]reply{}}
	m.server = httptest.NewServer(http.HandlerFunc(m.serve))
	t.Cleanup(m.server.Close)
	t.Setenv("QRDX_API_KEY", "")
	t.Setenv("QRDX_BASE_URL", "")
	client := NewClient(append([]Option{WithAPIKey("qrdx_test_key"), WithBaseURL(m.server.URL + "/v1/")}, opts...)...)
	client.sleep = func(ctx context.Context, d time.Duration) error { return ctx.Err() }
	client.jitter = func() float64 { return 0 }
	return m, client
}

// queue makes the next requests to op get these answers, in order.
func (m *mockAPI) queue(op string, replies ...reply) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.spec.op(op) // the name must exist
	m.queued[op] = append(m.queued[op], replies...)
}

func (m *mockAPI) received() []recorded {
	m.mu.Lock()
	defer m.mu.Unlock()
	return slices.Clone(m.requests)
}

// last is the last request; the test fails when there was none.
func (m *mockAPI) last() recorded {
	m.t.Helper()
	requests := m.received()
	if len(requests) == 0 {
		m.t.Fatal("the mock received no request")
	}
	return requests[len(requests)-1]
}

func (m *mockAPI) serve(w http.ResponseWriter, r *http.Request) {
	body, _ := io.ReadAll(r.Body)
	path, found := strings.CutPrefix(r.URL.EscapedPath(), "/v1")
	var op *operation
	for _, candidate := range m.spec.ops {
		if found && candidate.method == r.Method && candidate.match.MatchString(path) {
			op = candidate
			break
		}
	}
	if op == nil {
		m.t.Errorf("the API has no %s %s", r.Method, r.URL.Path)
		http.Error(w, "no such operation", http.StatusNotFound)
		return
	}
	m.mu.Lock()
	m.requests = append(m.requests, recorded{op.id, r.Method, r.URL.EscapedPath(), r.URL.Query(), r.Header.Clone(), body})
	var next *reply
	if replies := m.queued[op.id]; len(replies) > 0 {
		next, m.queued[op.id] = &replies[0], replies[1:]
	}
	m.mu.Unlock()

	for _, problem := range m.check(op, r, body) {
		m.t.Errorf("%s %s: %s", r.Method, r.URL.RequestURI(), problem)
	}
	if next != nil {
		m.answer(w, r, *next)
		return
	}
	if op.auth == "required" && r.Header.Get("Authorization") == "" {
		m.answerExample(w, op, http.StatusUnauthorized, "", nil, false)
		return
	}
	for _, status := range []int{200, 201, 204} {
		if _, ok := op.responses[status]; ok {
			format := r.URL.Query().Get("format")
			if strings.Contains(op.id, "Barcode") {
				format = r.URL.Query().Get("type")
			}
			m.answerExample(w, op, status, format, body, strings.Contains(r.Header.Get("Prefer"), "return=minimal"))
			return
		}
	}
	m.t.Errorf("%s has no success answer", op.id)
}

func (m *mockAPI) answer(w http.ResponseWriter, r *http.Request, next reply) {
	switch {
	case next.hangUp:
		conn, _, err := w.(http.Hijacker).Hijack()
		if err != nil {
			m.t.Errorf("hijacking: %v", err)
			return
		}
		_ = conn.Close()
		return
	case next.wait:
		<-r.Context().Done()
		return
	}
	for key, value := range next.header {
		w.Header().Set(key, value)
	}
	if w.Header().Get("Content-Type") == "" {
		w.Header().Set("Content-Type", "application/json")
	}
	w.WriteHeader(next.status)
	_, _ = io.WriteString(w, next.body)
}

// answerExample answers with the document's example for status: the first
// example by name (for a batch create, the first whose data is a list; with
// Prefer: return=minimal, the first named …Minimal), or for an image the one
// of the asked format's type.
func (m *mockAPI) answerExample(w http.ResponseWriter, op *operation, status int, format string, body []byte, minimal bool) {
	response := op.responses[status]
	content, _ := response["content"].(map[string]any)
	if len(content) == 0 {
		w.WriteHeader(status)
		return
	}
	contentType := imageType(format)
	if _, ok := content[contentType]; !ok || format == "" {
		if _, ok := content["application/json"]; ok {
			contentType = "application/json"
		}
	}
	media, ok := content[contentType].(map[string]any)
	if !ok {
		m.t.Errorf("%s answers %d with no %s", op.id, status, contentType)
		return
	}
	w.Header().Set("Content-Type", contentType)
	example, ok := exampleOf(media, bytes.HasPrefix(body, []byte("[")), minimal)
	if !ok {
		// Image types without an example: some bytes of that type
		w.WriteHeader(status)
		_, _ = fmt.Fprintf(w, "%s bytes", contentType)
		return
	}
	w.WriteHeader(status)
	if text, ok := example.(string); ok && contentType != "application/json" {
		_, _ = io.WriteString(w, text)
		return
	}
	_ = json.NewEncoder(w).Encode(example)
}

func exampleOf(media map[string]any, batch, minimal bool) (any, bool) {
	if example, ok := media["example"]; ok {
		return example, true
	}
	examples, _ := media["examples"].(map[string]any)
	names := sortedKeys(examples)
	if len(names) == 0 {
		return nil, false
	}
	for _, name := range names {
		value := examples[name].(map[string]any)["value"]
		object, _ := value.(map[string]any)
		data, _ := object["data"].([]any)
		if (data != nil) == batch && strings.HasSuffix(name, "Minimal") == minimal {
			return value, true
		}
	}
	return examples[names[0]].(map[string]any)["value"], true
}

// imageType is the content type the API answers a format or type with.
func imageType(format string) string {
	switch format {
	case "", "svg":
		return "image/svg+xml"
	case "ico":
		return "image/vnd.microsoft.icon"
	case "tiff", "tiff-cmyk":
		return "image/tiff"
	case "eps":
		return "application/postscript"
	case "jpg":
		return "image/jpeg"
	case "pdf":
		return "application/pdf"
	}
	return "image/" + format
}

// check returns what's wrong with a request under op's parameters and body
// schema.
func (m *mockAPI) check(op *operation, r *http.Request, body []byte) []string {
	var problems []string
	query := r.URL.Query()
	known := map[string]bool{}
	for _, param := range op.params {
		name := param["name"].(string)
		schema := param["schema"]
		required, _ := param["required"].(bool)
		var raw string
		var present bool
		switch param["in"] {
		case "query":
			known[name] = true
			if values, ok := query[name]; ok {
				present, raw = true, values[0]
				if len(values) > 1 {
					problems = append(problems, fmt.Sprintf("query %s is sent %d times", name, len(values)))
				}
			}
		case "header":
			raw = r.Header.Get(name)
			present = raw != ""
		default:
			problems = append(problems, fmt.Sprintf("the mock doesn't know parameters in %v", param["in"]))
		}
		if !present {
			if required {
				problems = append(problems, fmt.Sprintf("%s %s is required", param["in"], name))
			}
			continue
		}
		problems = append(problems, m.spec.validate(schema, m.paramValue(schema, raw), fmt.Sprintf("%s %s", param["in"], name))...)
	}
	// GET /qr's style is JSON text: it must be a valid Style
	if op.id == "getQrImage" && query.Get("style") != "" {
		var style any
		if err := decodeJSON([]byte(query.Get("style")), &style); err != nil {
			problems = append(problems, fmt.Sprintf("style isn't JSON: %v", err))
		} else {
			problems = append(problems, m.spec.validate(map[string]any{"$ref": "#/components/schemas/Style"}, style, "style")...)
		}
	}
	for name := range query {
		if !known[name] {
			problems = append(problems, fmt.Sprintf("query %s isn't a parameter of %s", name, op.id))
		}
	}
	switch {
	case op.body == nil && len(body) > 0:
		problems = append(problems, fmt.Sprintf("%s takes no body, and got %q", op.id, body))
	case op.body != nil && len(body) == 0:
		problems = append(problems, fmt.Sprintf("%s needs a JSON body", op.id))
	case op.body != nil:
		if ct := r.Header.Get("Content-Type"); ct != "application/json" {
			problems = append(problems, fmt.Sprintf("Content-Type is %q, not application/json", ct))
		}
		var value any
		if err := decodeJSON(body, &value); err != nil {
			problems = append(problems, fmt.Sprintf("the body isn't JSON: %v", err))
		} else {
			problems = append(problems, m.spec.validate(op.body, value, "body")...)
		}
	}
	switch op.auth {
	case "none":
		// GET /qr's logoFileId "needs Authorization: Bearer qrdx_… from the
		// workspace that owns the file" (its description)
		keyed := op.id == "getQrImage" && query.Get("logoFileId") != ""
		if r.Header.Get("Authorization") != "" && !keyed {
			problems = append(problems, op.id+" needs no key, and the client sent one")
		}
	case "required", "optional":
		if auth := r.Header.Get("Authorization"); auth != "" && !strings.HasPrefix(auth, "Bearer ") {
			problems = append(problems, fmt.Sprintf("Authorization %q isn't a bearer token", auth))
		}
	}
	return problems
}

// paramValue reads a parameter's text as its schema's type.
func (m *mockAPI) paramValue(schema any, raw string) any {
	resolved, _ := m.spec.resolve(schema).(map[string]any)
	switch resolved["type"] {
	case "integer", "number":
		if _, err := strconv.ParseFloat(raw, 64); err == nil {
			return json.Number(raw)
		}
	case "boolean":
		if b, err := strconv.ParseBool(raw); err == nil {
			return b
		}
	}
	return raw
}
