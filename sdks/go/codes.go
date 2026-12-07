package qrdx

import (
	"bytes"
	"cmp"
	"context"
	"crypto/rand"
	"fmt"
	"iter"
	"net/http"
	"net/url"
	"strconv"
	"time"
)

// CodesService manages dynamic codes: client.Codes.
type CodesService struct{ c *Client }

// CodeListParams filters a list of codes.
type CodeListParams struct {
	// Status is "active" (the default), "archived" or "all".
	Status string
	// Q searches titles, destinations and slugs.
	Q string
	// Limit is the page size, from 1 to 100 (50 by default; All uses 100).
	Limit int
	// Offset skips that many codes.
	Offset int
}

// List returns one page of codes (GET /codes).
func (s *CodesService) List(ctx context.Context, params *CodeListParams) (*Page[Code], error) {
	if params == nil {
		params = &CodeListParams{}
	}
	req := newRequest(http.MethodGet, "/codes")
	req.query = query("status", params.Status, "q", params.Q, "limit", count(params.Limit), "offset", count(params.Offset))
	return getPage[Code](ctx, s.c, req)
}

// All returns every code, page by page, starting at params.Offset. It
// stops at the first error, which it yields.
func (s *CodesService) All(ctx context.Context, params *CodeListParams) iter.Seq2[Code, error] {
	p := CodeListParams{}
	if params != nil {
		p = *params
	}
	p.Limit = cmp.Or(p.Limit, 100)
	return pages(func(offset int) (*Page[Code], error) {
		p.Offset = offset
		return s.List(ctx, &p)
	}, p.Offset)
}

// Create creates a dynamic code (POST /codes). Its ShortLink is what the QR
// code encodes.
func (s *CodesService) Create(ctx context.Context, code CodeInput, opts *CreateOptions) (*Code, error) {
	return getData[Code](ctx, s.c, createRequest(code, opts, false))
}

// CreateMany creates up to 1,000 codes in one request, all or none (Pro).
func (s *CodesService) CreateMany(ctx context.Context, codes []CodeInput, opts *CreateOptions) ([]Code, error) {
	if len(codes) == 0 {
		return nil, fmt.Errorf("qrdx: CreateMany needs at least one code")
	}
	created, err := getData[[]Code](ctx, s.c, createRequest(codes, opts, false))
	if err != nil {
		return nil, err
	}
	return *created, nil
}

// CreateManyMinimal is [CodesService.CreateMany] with Prefer: return=minimal:
// each code comes back as a [CodeSummary] (id, links, destination, title,
// status, creation time) instead of a full [Code], so a large batch answers
// faster and stays under the 4 MB a response can carry. [CodesService.Get]
// returns a code in full.
func (s *CodesService) CreateManyMinimal(ctx context.Context, codes []CodeInput, opts *CreateOptions) ([]CodeSummary, error) {
	if len(codes) == 0 {
		return nil, fmt.Errorf("qrdx: CreateManyMinimal needs at least one code")
	}
	created, err := getData[[]CodeSummary](ctx, s.c, createRequest(codes, opts, true))
	if err != nil {
		return nil, err
	}
	return *created, nil
}

func createRequest(body any, opts *CreateOptions, minimal bool) *request {
	if opts == nil {
		opts = &CreateOptions{}
	}
	key := opts.IdempotencyKey
	if key == "" {
		key = newUUID()
	}
	req := newRequest(http.MethodPost, "/codes")
	req.body = body
	// The key makes a repeat return the first try's codes, so it's safe to retry
	req.retrySafe = true
	req.header.Set("Idempotency-Key", key)
	if minimal {
		req.header.Set("Prefer", "return=minimal")
	}
	return req
}

// Get returns a code (GET /codes/{id}).
func (s *CodesService) Get(ctx context.Context, id string) (*Code, error) {
	escaped, err := pathID("the code id", id)
	if err != nil {
		return nil, err
	}
	return getData[Code](ctx, s.c, newRequest(http.MethodGet, "/codes/"+escaped))
}

// Update changes a code (PATCH /codes/{id}); only the fields set in update
// are sent.
func (s *CodesService) Update(ctx context.Context, id string, update CodeUpdate) (*Code, error) {
	escaped, err := pathID("the code id", id)
	if err != nil {
		return nil, err
	}
	req := newRequest(http.MethodPatch, "/codes/"+escaped)
	if req.body, err = nonEmpty(update); err != nil {
		return nil, err
	}
	return getData[Code](ctx, s.c, req)
}

// Delete deletes a code (DELETE /codes/{id}). Its short link stops working.
func (s *CodesService) Delete(ctx context.Context, id string) (*Deleted, error) {
	escaped, err := pathID("the code id", id)
	if err != nil {
		return nil, err
	}
	return getData[Deleted](ctx, s.c, newRequest(http.MethodDelete, "/codes/"+escaped))
}

// ScanParams picks the scans of [CodesService.Scans].
type ScanParams struct {
	// Range is the period (30 days by default).
	Range ScanRange
	// Limit asks for up to 500 individual scans as Events (none by default).
	Limit int
	// Before starts the events before this time (a NextBefore).
	Before time.Time
}

// Scans returns a code's scan analytics for a range (GET /codes/{id}/scans).
func (s *CodesService) Scans(ctx context.Context, id string, params *ScanParams) (*ScanAnalytics, error) {
	escaped, err := pathID("the code id", id)
	if err != nil {
		return nil, err
	}
	if params == nil {
		params = &ScanParams{}
	}
	req := newRequest(http.MethodGet, "/codes/"+escaped+"/scans")
	before := ""
	if !params.Before.IsZero() {
		before = params.Before.UTC().Format(time.RFC3339Nano)
	}
	req.query = query("range", string(params.Range), "limit", count(params.Limit), "before", before)
	return getData[ScanAnalytics](ctx, s.c, req)
}

// ScanEvents returns every individual scan in the range, newest first,
// following NextBefore, pageSize at a time (500 when 0).
func (s *CodesService) ScanEvents(ctx context.Context, id string, scanRange ScanRange, pageSize int) iter.Seq2[ScanEvent, error] {
	return func(yield func(ScanEvent, error) bool) {
		params := ScanParams{Range: scanRange, Limit: cmp.Or(pageSize, 500)}
		for {
			result, err := s.Scans(ctx, id, &params)
			if err != nil {
				yield(ScanEvent{}, err)
				return
			}
			for _, event := range result.Events {
				if !yield(event, nil) {
					return
				}
			}
			if result.NextBefore == nil || len(result.Events) == 0 {
				return
			}
			params.Before = *result.NextBefore
		}
	}
}

// AliasesService manages path aliases, a code's old links on its custom
// domain: client.Aliases.
type AliasesService struct{ c *Client }

// List returns a code's path aliases (GET /codes/{id}/aliases).
func (s *AliasesService) List(ctx context.Context, codeID string) ([]PathAlias, error) {
	escaped, err := pathID("the code id", codeID)
	if err != nil {
		return nil, err
	}
	aliases, err := getData[[]PathAlias](ctx, s.c, newRequest(http.MethodGet, "/codes/"+escaped+"/aliases"))
	if err != nil {
		return nil, err
	}
	return *aliases, nil
}

// Add makes path (such as "/r/abc") on the code's custom domain open the
// code (POST /codes/{id}/aliases).
func (s *AliasesService) Add(ctx context.Context, codeID, path string) (*PathAlias, error) {
	escaped, err := pathID("the code id", codeID)
	if err != nil {
		return nil, err
	}
	req := newRequest(http.MethodPost, "/codes/"+escaped+"/aliases")
	req.body = map[string]string{"path": path}
	// Adding an alias the code already has answers 200 with it
	req.retrySafe = true
	return getData[PathAlias](ctx, s.c, req)
}

// Delete removes a path alias (DELETE /codes/{id}/aliases/{aliasId}).
func (s *AliasesService) Delete(ctx context.Context, codeID, aliasID string) (*Deleted, error) {
	code, err := pathID("the code id", codeID)
	if err != nil {
		return nil, err
	}
	alias, err := pathID("the alias id", aliasID)
	if err != nil {
		return nil, err
	}
	return getData[Deleted](ctx, s.c, newRequest(http.MethodDelete, "/codes/"+code+"/aliases/"+alias))
}

// getPage sends req and reads a page of a list.
func getPage[T any](ctx context.Context, c *Client, req *request) (*Page[T], error) {
	resp, err := c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	page, err := decode[Page[T]](req, resp)
	if err != nil {
		return nil, err
	}
	return &page, nil
}

// pages yields every item of a list, fetching pages from offset on.
func pages[T any](fetch func(offset int) (*Page[T], error), offset int) iter.Seq2[T, error] {
	return func(yield func(T, error) bool) {
		for {
			page, err := fetch(offset)
			if err != nil {
				var zero T
				yield(zero, err)
				return
			}
			for _, item := range page.Data {
				if !yield(item, nil) {
					return
				}
			}
			if len(page.Data) == 0 || !page.HasMore() {
				return
			}
			offset += len(page.Data)
		}
	}
}

// query makes query parameters from name, value pairs, leaving out empty
// values.
func query(pairs ...string) url.Values {
	values := url.Values{}
	for i := 0; i+1 < len(pairs); i += 2 {
		if pairs[i+1] != "" {
			values.Set(pairs[i], pairs[i+1])
		}
	}
	return values
}

// count writes a positive number, or "" for 0.
func count(n int) string {
	if n == 0 {
		return ""
	}
	return strconv.Itoa(n)
}

// nonEmpty returns v, or an error when it sets no field.
func nonEmpty(v any) (any, error) {
	data, err := marshal(v)
	if err != nil {
		return nil, err
	}
	if bytes.Equal(data, []byte("{}")) {
		return nil, errNoFields
	}
	return v, nil
}

// newUUID returns a random (version 4) UUID.
func newUUID() string {
	var b [16]byte
	_, _ = rand.Read(b[:]) // never fails (crypto/rand)
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}
