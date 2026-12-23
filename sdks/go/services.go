package qrdx

import (
	"cmp"
	"context"
	"fmt"
	"iter"
	"net/http"
)

// ConversionsService reports conversions (Business): client.Conversions.
type ConversionsService struct{ c *Client }

// Create reports a conversion (POST /conversions) by the scan's SID or the
// code's id. It sends the API key when the client has one; without it, the
// scan's SID alone identifies the code.
func (s *ConversionsService) Create(ctx context.Context, params ConversionParams) (*Conversion, error) {
	if params.SID == "" && params.Code == "" {
		return nil, fmt.Errorf("qrdx: a conversion needs a SID or a Code")
	}
	req := newRequest(http.MethodPost, "/conversions")
	req.body = params
	req.auth = authOptional
	// Your own id makes a repeat return the first one (Duplicate)
	req.retrySafe = params.ID != ""
	resp, err := s.c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	conversion, err := decode[Conversion](req, resp)
	if err != nil {
		return nil, err
	}
	return &conversion, nil
}

// HooksService manages REST hooks: client.Hooks.
type HooksService struct{ c *Client }

// List returns the workspace's hooks (GET /hooks).
func (s *HooksService) List(ctx context.Context) ([]Hook, error) {
	hooks, err := getData[[]Hook](ctx, s.c, newRequest(http.MethodGet, "/hooks"))
	if err != nil {
		return nil, err
	}
	return *hooks, nil
}

// Create subscribes targetURL to events (POST /hooks). The answer's Secret
// signs the deliveries and is shown only once.
func (s *HooksService) Create(ctx context.Context, targetURL string, events ...HookEvent) (*CreatedHook, error) {
	if targetURL == "" || len(events) == 0 {
		return nil, fmt.Errorf("qrdx: a hook needs a target URL and at least one event")
	}
	req := newRequest(http.MethodPost, "/hooks")
	req.body = struct {
		TargetURL string      `json:"target_url"`
		Events    []HookEvent `json:"events"`
	}{targetURL, events}
	resp, err := s.c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	hook, err := decode[CreatedHook](req, resp)
	if err != nil {
		return nil, err
	}
	return &hook, nil
}

// Get returns a hook (GET /hooks/{id}).
func (s *HooksService) Get(ctx context.Context, id string) (*Hook, error) {
	escaped, err := pathID("the hook id", id)
	if err != nil {
		return nil, err
	}
	return getData[Hook](ctx, s.c, newRequest(http.MethodGet, "/hooks/"+escaped))
}

// Delete unsubscribes a hook (DELETE /hooks/{id}).
func (s *HooksService) Delete(ctx context.Context, id string) error {
	escaped, err := pathID("the hook id", id)
	if err != nil {
		return err
	}
	_, err = s.c.do(ctx, newRequest(http.MethodDelete, "/hooks/"+escaped))
	return err
}

// Samples returns sample payloads of event, shaped like real deliveries
// (GET /hooks/sample).
func (s *HooksService) Samples(ctx context.Context, event HookEvent) ([]WebhookEvent, error) {
	if event == "" {
		return nil, fmt.Errorf("qrdx: Samples needs an event")
	}
	req := newRequest(http.MethodGet, "/hooks/sample")
	req.query = query("event", string(event))
	resp, err := s.c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	return decode[[]WebhookEvent](req, resp)
}

// TriggerSamples returns sample payloads for a named Zapier or Make trigger
// (GET /hooks/triggers/{trigger}).
func (s *HooksService) TriggerSamples(ctx context.Context, trigger string) ([]WebhookEvent, error) {
	escaped, err := pathID("the trigger", trigger)
	if err != nil {
		return nil, err
	}
	req := newRequest(http.MethodGet, "/hooks/triggers/"+escaped)
	resp, err := s.c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	return decode[[]WebhookEvent](req, resp)
}

// SubscribeTrigger subscribes targetURL to one named trigger
// (POST /hooks/triggers/{trigger}). The answer's Secret is shown only once.
func (s *HooksService) SubscribeTrigger(ctx context.Context, trigger, targetURL string) (*CreatedHook, error) {
	escaped, err := pathID("the trigger", trigger)
	if err != nil {
		return nil, err
	}
	if targetURL == "" {
		return nil, fmt.Errorf("qrdx: a trigger subscription needs a target URL")
	}
	req := newRequest(http.MethodPost, "/hooks/triggers/"+escaped)
	req.body = struct {
		TargetURL string `json:"target_url"`
	}{targetURL}
	resp, err := s.c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	hook, err := decode[CreatedHook](req, resp)
	if err != nil {
		return nil, err
	}
	return &hook, nil
}

// UnsubscribeTrigger unsubscribes a named trigger
// (DELETE /hooks/triggers/{trigger}/{id}).
func (s *HooksService) UnsubscribeTrigger(ctx context.Context, trigger, id string) error {
	escapedTrigger, err := pathID("the trigger", trigger)
	if err != nil {
		return err
	}
	escapedID, err := pathID("the hook id", id)
	if err != nil {
		return err
	}
	_, err = s.c.do(ctx, newRequest(http.MethodDelete, "/hooks/triggers/"+escapedTrigger+"/"+escapedID))
	return err
}

// ActionsService runs Zapier and Make actions: client.Actions.
type ActionsService struct{ c *Client }

// Run runs one named action (POST /actions/{action}).
func (s *ActionsService) Run(ctx context.Context, action string, body map[string]any) (map[string]any, error) {
	escaped, err := pathID("the action", action)
	if err != nil {
		return nil, err
	}
	if body == nil {
		return nil, fmt.Errorf("qrdx: an action needs a body")
	}
	req := newRequest(http.MethodPost, "/actions/"+escaped)
	req.body = body
	data, err := getData[map[string]any](ctx, s.c, req)
	if err != nil {
		return nil, err
	}
	return *data, nil
}

// ThemesService reads saved themes: client.Themes.
type ThemesService struct{ c *Client }

// List returns the workspace's saved themes (GET /themes).
func (s *ThemesService) List(ctx context.Context) ([]Theme, error) {
	themes, err := getData[[]Theme](ctx, s.c, newRequest(http.MethodGet, "/themes"))
	if err != nil {
		return nil, err
	}
	return *themes, nil
}

// Get returns a saved theme (GET /themes/{themeId}).
func (s *ThemesService) Get(ctx context.Context, id string) (*Theme, error) {
	escaped, err := pathID("the theme id", id)
	if err != nil {
		return nil, err
	}
	return getData[Theme](ctx, s.c, newRequest(http.MethodGet, "/themes/"+escaped))
}

// BrandKit returns the workspace Brand Kit (GET /brand-kit).
func (s *ThemesService) BrandKit(ctx context.Context) (*BrandKit, error) {
	return getData[BrandKit](ctx, s.c, newRequest(http.MethodGet, "/brand-kit"))
}

// CommunityService reads the community library, with no key:
// client.Community.
type CommunityService struct{ c *Client }

// CommunityListParams filters the community library.
type CommunityListParams struct {
	Type CommunityItemType
	Q    string
	Tag  string
	// Limit is the page size, from 1 to 50 (20 by default; All uses 50).
	Limit  int
	Offset int
}

// List returns one page of community items (GET /community/items).
func (s *CommunityService) List(ctx context.Context, params *CommunityListParams) (*Page[CommunityItem], error) {
	if params == nil {
		params = &CommunityListParams{}
	}
	req := newRequest(http.MethodGet, "/community/items")
	req.query = query(
		"type", string(params.Type),
		"q", params.Q,
		"tag", params.Tag,
		"limit", count(params.Limit),
		"offset", count(params.Offset),
	)
	req.auth = authNone
	return getPage[CommunityItem](ctx, s.c, req)
}

// All returns every matching community item, page by page.
func (s *CommunityService) All(ctx context.Context, params *CommunityListParams) iter.Seq2[CommunityItem, error] {
	p := CommunityListParams{}
	if params != nil {
		p = *params
	}
	p.Limit = cmp.Or(p.Limit, 50)
	return pages(func(offset int) (*Page[CommunityItem], error) {
		p.Offset = offset
		return s.List(ctx, &p)
	}, p.Offset)
}

// Get returns one community item, such as "frame:wifi-card"
// (GET /community/items/{id}). Draw a frame or theme with
// [RenderParams].Item.
func (s *CommunityService) Get(ctx context.Context, id string) (*CommunityItemDetail, error) {
	escaped, err := pathID("the item id", id)
	if err != nil {
		return nil, err
	}
	req := newRequest(http.MethodGet, "/community/items/"+escaped)
	req.auth = authNone
	return getData[CommunityItemDetail](ctx, s.c, req)
}

// ArtService paints QR codes into AI artwork: client.Art. Each image uses
// one credit of the workspace's monthly allowance; a failed one uses none,
// so a server error is retried.
type ArtService struct{ c *Client }

// ArtParams describe an artwork. Text or Code is required.
type ArtParams struct {
	// Text is what the QR code encodes, up to 300 characters.
	Text string `json:"text,omitempty"`
	// Code is a dynamic code's id: the art encodes its short link.
	Code string `json:"code,omitempty"`
	// Prompt describes the artwork, up to 400 characters.
	Prompt         string `json:"prompt,omitempty"`
	NegativePrompt string `json:"negativePrompt,omitempty"`
	// Visibility is how strongly the code shows, from 0 to 100 (50 by
	// default).
	Visibility *int `json:"visibility,omitempty"`
	// Creativity is from 0 to 100 (45 by default).
	Creativity *int `json:"creativity,omitempty"`
	// Seed repeats an artwork, from 0 to 4294967295.
	Seed *int64 `json:"seed,omitempty"`
	// Reference is a PNG or JPEG data: URL of colours and shapes to follow.
	Reference string `json:"reference,omitempty"`
	// Mode is "code" (the default), "scene" or "photo".
	Mode string `json:"mode,omitempty"`
	// Style is a preset look, such as "watercolor" or "pixel-art".
	Style string `json:"style,omitempty"`
	// Photo is your picture for "photo" mode, a PNG or JPEG data: URL.
	Photo string `json:"photo,omitempty"`
}

// ArtResult is an artwork and the credits left.
type ArtResult struct {
	Data ArtImage `json:"data"`
	// Credits is nil for keys that don't draw on a plan's credits.
	Credits *ArtCredits `json:"credits"`
}

// ArtImage is an artwork.
type ArtImage struct {
	// ImageURL is the artwork as a PNG data: URL.
	ImageURL string `json:"imageUrl"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
	Seed     int64  `json:"seed"`
	Mode     string `json:"mode"`
	// Blend is how the code was blended into the picture: "none", "least"
	// or "image-qr".
	Blend         string  `json:"blend"`
	BlendStrength float64 `json:"blendStrength"`
	// Text is what the code encodes.
	Text       string       `json:"text"`
	Code       *ArtCodeLink `json:"code"`
	Visibility int          `json:"visibility"`
	Creativity int          `json:"creativity"`
	// WrittenPrompt is the prompt written for you in "scene" mode.
	WrittenPrompt string `json:"writtenPrompt,omitempty"`
}

// ArtCodeLink is the dynamic code an artwork encodes.
type ArtCodeLink struct {
	ID        string `json:"id"`
	ShortLink string `json:"shortLink"`
}

// ArtCredits is the workspace's AI art allowance.
type ArtCredits struct {
	// Plan is "free", "pro" or "business".
	Plan string `json:"plan"`
	// Limit and Remaining are nil when the plan has no limit.
	Limit     *int   `json:"limit"`
	Used      int    `json:"used"`
	Remaining *int   `json:"remaining"`
	Pooled    bool   `json:"pooled"`
	ResetsAt  string `json:"resetsAt"`
}

func artRequest(params ArtParams, format string) (*request, error) {
	if params.Text == "" && params.Code == "" {
		return nil, fmt.Errorf("qrdx: art needs Text or Code")
	}
	req := newRequest(http.MethodPost, "/art")
	req.body = params
	req.retrySafe = true
	if format != "" {
		req.query = query("format", format)
	}
	return req, nil
}

// Create paints a QR code into AI artwork (POST /art).
func (s *ArtService) Create(ctx context.Context, params ArtParams) (*ArtResult, error) {
	req, err := artRequest(params, "")
	if err != nil {
		return nil, err
	}
	resp, err := s.c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	result, err := decode[ArtResult](req, resp)
	if err != nil {
		return nil, err
	}
	return &result, nil
}

// CreatePNG paints the same artwork as [ArtService.Create], as PNG bytes
// (POST /art?format=png).
func (s *ArtService) CreatePNG(ctx context.Context, params ArtParams) (*Image, error) {
	req, err := artRequest(params, "png")
	if err != nil {
		return nil, err
	}
	return getImage(ctx, s.c, req)
}
