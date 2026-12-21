package qrdx

import (
	"encoding/json"
	"time"
)

// Code is a dynamic QR code. The QR code encodes ShortLink, which sends
// scans on to DestinationURL (or to a hosted page, when Kind is "page").
type Code struct {
	ID        string `json:"id"`
	Slug      string `json:"slug"`
	ShortLink string `json:"shortLink"`
	// DefaultShortLink is the qrdx.dev link of a code on a custom domain.
	DefaultShortLink *string `json:"defaultShortLink"`
	// NFCLink is the link to write to an NFC tag; its taps count as scans.
	NFCLink        string      `json:"nfcLink"`
	Domain         *CodeDomain `json:"domain"`
	DestinationURL string      `json:"destinationUrl"`
	Title          *string     `json:"title"`
	ContentType    string      `json:"contentType"`
	// Kind is "redirect" or "page".
	Kind   string  `json:"kind"`
	PageID *string `json:"pageId"`
	// Status is "active", "archived" or "disabled".
	Status string `json:"status"`
	// Style is nil when the code has none.
	Style          *Style     `json:"style"`
	ScanCount      int64      `json:"scanCount"`
	LastScannedAt  *time.Time `json:"lastScannedAt"`
	ArchivedAt     *time.Time `json:"archivedAt"`
	CreatedAt      time.Time  `json:"createdAt"`
	UpdatedAt      time.Time  `json:"updatedAt"`
	OrganizationID *string    `json:"organizationId"`
	// PreciseLocation asks scanners to share their GPS position.
	PreciseLocation bool `json:"preciseLocation"`
	// LinkPreview is the card chat and social apps show when the short link
	// is shared; nil when the code has none.
	LinkPreview *LinkPreview `json:"linkPreview"`
	// Frozen codes are over the plan's limit and don't redirect.
	Frozen bool `json:"frozen"`
}

// CodeSummary is a created code as [CodesService.CreateManyMinimal] returns
// it (Prefer: return=minimal): these fields only, none of a [Code]'s design,
// scans or other fields.
type CodeSummary struct {
	ID        string `json:"id"`
	Slug      string `json:"slug"`
	ShortLink string `json:"shortLink"`
	// DefaultShortLink is the qrdx.dev link of a code on a custom domain.
	DefaultShortLink *string `json:"defaultShortLink"`
	// NFCLink is the link to write to an NFC tag; its taps count as scans.
	NFCLink        string  `json:"nfcLink"`
	DestinationURL string  `json:"destinationUrl"`
	Title          *string `json:"title"`
	// Status is "active", "archived" or "disabled".
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"createdAt"`
}

// CodeDomain is the custom domain a code's short link is on.
type CodeDomain struct {
	ID       string `json:"id"`
	Hostname string `json:"hostname"`
	Verified bool   `json:"verified"`
}

// CodeInput is a code to create.
type CodeInput struct {
	DestinationURL string `json:"destinationUrl"`
	Title          string `json:"title,omitempty"`
	Style          *Style `json:"style,omitempty"`
	// DomainID puts the short link on one of the workspace's custom domains.
	DomainID string `json:"domainId,omitempty"`
	// Slug is the short link's back half, when you choose it.
	Slug string `json:"slug,omitempty"`
	// LinkPreview sets the card chat and social apps show for the short link.
	LinkPreview *LinkPreview `json:"linkPreview,omitempty"`
}

// LinkPreview is the card chat and social apps show when a code's short
// link is shared: served to their link-preview bots only. Empty fields are
// left out of the card.
type LinkPreview struct {
	// Title is up to 70 characters.
	Title *string `json:"title"`
	// Description is up to 200 characters.
	Description *string `json:"description"`
	// Image is an https link to the card's image.
	Image *string `json:"image"`
}

// CodeUpdate changes a code: only the fields that are set are sent.
type CodeUpdate struct {
	DestinationURL string `json:"destinationUrl,omitempty"`
	// Title: [Set] a new one, or [Clear] it.
	Title Nullable[string] `json:"title,omitzero"`
	// Style replaces the code's style.
	Style *Style `json:"style,omitempty"`
	// DomainID: [Set] a custom domain, or [Clear] for the default one.
	DomainID Nullable[string] `json:"domainId,omitzero"`
	Slug     string           `json:"slug,omitempty"`
	// Archived archives (true) or restores (false) the code.
	Archived *bool `json:"archived,omitempty"`
	// Kind is "redirect" or "page".
	Kind string `json:"kind,omitempty"`
	// PageID points a "page" code at a page the workspace already has.
	PageID string `json:"pageId,omitempty"`
	// Page creates a hosted page for the code.
	Page            *CodePage `json:"page,omitempty"`
	PreciseLocation *bool     `json:"preciseLocation,omitempty"`
	// LinkPreview: [Set] a new card, or [Clear] it.
	LinkPreview Nullable[LinkPreview] `json:"linkPreview,omitzero"`
}

// CodePage is a hosted page to create for a code.
type CodePage struct {
	// Type is the page type, such as "links" or "menu".
	Type      string           `json:"type"`
	VariantID Nullable[string] `json:"variantId,omitzero"`
	Title     Nullable[string] `json:"title,omitzero"`
	// Content is the page's content, in the shape its type takes.
	Content json.RawMessage `json:"content,omitempty"`
}

// CreateOptions are the options of [CodesService.Create],
// [CodesService.CreateMany] and [CodesService.CreateManyMinimal].
type CreateOptions struct {
	// IdempotencyKey makes a repeat of the request return what the first
	// one made. Each call gets a new random key when it's empty, so a retry
	// after a timeout never creates a code twice.
	IdempotencyKey string
}

// Deleted is the answer to a delete.
type Deleted struct {
	ID      string `json:"id"`
	Deleted bool   `json:"deleted"`
	// Trashed is true when a saved barcode went to the trash.
	Trashed bool `json:"trashed,omitempty"`
}

// ScanRange is a period of scan analytics.
type ScanRange string

// The scan ranges.
const (
	Range7Days   ScanRange = "7d"
	Range30Days  ScanRange = "30d"
	Range90Days  ScanRange = "90d"
	Range6Months ScanRange = "6m"
	Range365Days ScanRange = "365d"
	Range3Years  ScanRange = "1095d"
	RangeAll     ScanRange = "all"
)

// ScanAnalytics is a code's scans over a range.
type ScanAnalytics struct {
	CodeID string    `json:"codeId"`
	Range  ScanRange `json:"range"`
	// RetentionDays is how far back the plan keeps scans (nil: no limit).
	RetentionDays *int      `json:"retentionDays"`
	From          time.Time `json:"from"`
	Days          int       `json:"days"`
	Total         int64     `json:"total"`
	Unique        int64     `json:"unique"`
	// Interval is the series' step: "day", "week" or "month".
	Interval  string           `json:"interval"`
	Series    []ScanCount      `json:"series"`
	Countries []ScanValueCount `json:"countries"`
	Cities    []ScanCityCount  `json:"cities"`
	Devices   []ScanValueCount `json:"devices"`
	OS        []ScanValueCount `json:"os"`
	Browsers  []ScanValueCount `json:"browsers"`
	Referrers []ScanValueCount `json:"referrers"`
	Sources   ScanSources      `json:"sources"`
	// PreciseLocations is set when the code asks for GPS positions.
	PreciseLocations *PreciseLocations `json:"preciseLocations"`
	// Events are individual scans, newest first, when the call asked for them.
	Events []ScanEvent `json:"events,omitempty"`
	// NextBefore is where the next page of events starts (nil: no more).
	NextBefore *time.Time `json:"nextBefore,omitempty"`
}

// ScanCount is the scans of one step of the series.
type ScanCount struct {
	Date  string `json:"date"`
	Count int64  `json:"count"`
}

// ScanValueCount is the scans with one value (a country, a device…).
type ScanValueCount struct {
	Value *string `json:"value"`
	Count int64   `json:"count"`
}

// ScanCityCount is the scans from one city.
type ScanCityCount struct {
	City    *string `json:"city"`
	Country *string `json:"country"`
	Count   int64   `json:"count"`
}

// ScanSources splits the scans between the QR code and NFC taps.
type ScanSources struct {
	QR  int64 `json:"qr"`
	NFC int64 `json:"nfc"`
}

// PreciseLocations are the GPS positions scanners shared.
type PreciseLocations struct {
	Asked  int64           `json:"asked"`
	Shared int64           `json:"shared"`
	Points []LocationPoint `json:"points"`
}

// LocationPoint is a place scans came from.
type LocationPoint struct {
	Latitude      float64   `json:"latitude"`
	Longitude     float64   `json:"longitude"`
	Count         int64     `json:"count"`
	AccuracyM     *int      `json:"accuracyM"`
	LastScannedAt time.Time `json:"lastScannedAt"`
}

// ScanEvent is one scan.
type ScanEvent struct {
	ScannedAt time.Time `json:"scannedAt"`
	Country   *string   `json:"country"`
	Region    *string   `json:"region"`
	City      *string   `json:"city"`
	// DeviceType is "mobile", "tablet", "desktop" or "other".
	DeviceType *string `json:"deviceType"`
	OS         *string `json:"os"`
	Browser    *string `json:"browser"`
	Referer    *string `json:"referer"`
	// Source is "qr" or "nfc".
	Source            string   `json:"source"`
	Latitude          *float64 `json:"latitude"`
	Longitude         *float64 `json:"longitude"`
	LocationAccuracyM *int     `json:"locationAccuracyM"`
	// LocationSource is "gps" or "ip".
	LocationSource *string `json:"locationSource"`
}

// PathAlias is an old link on a code's custom domain that opens the code.
type PathAlias struct {
	ID        string    `json:"id"`
	Path      string    `json:"path"`
	URL       string    `json:"url"`
	CreatedAt time.Time `json:"createdAt"`
}

// ConversionParams reports a conversion: a sale or sign-up that came from a
// scan, found by the scan's SID or by the code's id.
type ConversionParams struct {
	// SID is the scan id QRdx added to the destination URL (qrdx_sid).
	SID string `json:"sid,omitempty"`
	// Code is the code's id, when there's no SID.
	Code string `json:"code,omitempty"`
	// Name is the conversion's name ("conversion" by default), such as
	// "purchase".
	Name string `json:"name,omitempty"`
	// Value is the amount, with up to 2 decimals, such as "19.99". It goes
	// as a JSON string, which the API reads exactly.
	Value string `json:"value,omitempty"`
	// Currency is a three-letter code, such as "EUR".
	Currency string `json:"currency,omitempty"`
	// ID is your own id for the conversion, such as an order number. A
	// repeat with the same ID is answered with Duplicate set, so the call
	// is retried after a server error only when it has one.
	ID string `json:"id,omitempty"`
	// Metadata is up to 40-character keys with string, number, boolean or
	// nil values.
	Metadata map[string]any `json:"metadata,omitempty"`
}

// Conversion is a recorded conversion.
type Conversion struct {
	ID     string  `json:"id"`
	CodeID string  `json:"codeId"`
	ScanID *string `json:"scanId"`
	// Duplicate is true when a conversion with the same ID was already
	// recorded; this is that one.
	Duplicate bool `json:"duplicate"`
}

// HookEvent is an event a hook can subscribe to.
type HookEvent string

// The events.
const (
	EventScanCreated   HookEvent = "scan.created"
	EventScanMilestone HookEvent = "scan.milestone"
	EventCodeCreated   HookEvent = "code.created"
	EventCodeUpdated   HookEvent = "code.updated"
	EventFormSubmitted HookEvent = "form.submitted"
)

// Hook is a REST hook: QRdx posts its events to TargetURL.
type Hook struct {
	ID        string      `json:"id"`
	TargetURL string      `json:"target_url"`
	Events    []HookEvent `json:"events"`
	// Event is the first event, for clients that subscribe to one.
	Event     *HookEvent `json:"event"`
	Active    bool       `json:"active"`
	CreatedAt time.Time  `json:"created_at"`
}

// CreatedHook is a new hook, with its signing secret.
type CreatedHook struct {
	Hook
	// Secret signs the hook's deliveries (check them with package webhook).
	// The API shows it only once.
	Secret string `json:"secret"`
}

// WebhookEvent is an event, as delivered to a hook. Data's shape depends on
// Type; decode it into your own struct.
type WebhookEvent struct {
	ID        string          `json:"id"`
	Type      HookEvent       `json:"type"`
	CreatedAt time.Time       `json:"created_at"`
	Data      json.RawMessage `json:"data"`
}

// Profile is the user an API key or token acts for.
type Profile struct {
	ID    string  `json:"id"`
	Name  string  `json:"name"`
	Email string  `json:"email"`
	Image *string `json:"image"`
}

// Theme is a saved theme.
type Theme struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Style     Style     `json:"style"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// CommunityItemType is a kind of community item.
type CommunityItemType string

// The kinds of community item.
const (
	CommunityFrame        CommunityItemType = "frame"
	CommunityTheme        CommunityItemType = "theme"
	CommunityCollection   CommunityItemType = "collection"
	CommunityPageTemplate CommunityItemType = "page-template"
	CommunityKit          CommunityItemType = "kit"
)

// CommunityItem is a frame, theme, collection, page template or kit in the
// community library.
type CommunityItem struct {
	// ID is the item's id, such as "frame:wifi-card"; [RenderParams].Item
	// draws a frame or theme by it.
	ID          string            `json:"id"`
	Type        CommunityItemType `json:"type"`
	Name        string            `json:"name"`
	Description *string           `json:"description"`
	Creator     CommunityCreator  `json:"creator"`
	Official    bool              `json:"official"`
	Tags        []string          `json:"tags"`
	Likes       int64             `json:"likes"`
	Uses        int64             `json:"uses"`
	Version     int               `json:"version"`
	License     string            `json:"license"`
	URL         string            `json:"url"`
	PublishedAt *string           `json:"publishedAt"`
	// ItemCount is a collection's or kit's number of items.
	ItemCount *int `json:"itemCount,omitempty"`
}

// CommunityCreator is who published a community item.
type CommunityCreator struct {
	Handle   *string `json:"handle"`
	Name     string  `json:"name"`
	Official bool    `json:"official"`
	Verified bool    `json:"verified"`
}

// CommunityItemDetail is one community item in full.
type CommunityItemDetail struct {
	CommunityItem
	// Style is a frame's or theme's design.
	Style        *Style   `json:"style"`
	ContentTypes []string `json:"contentTypes"`
	// ScanScore is how reliably the design scans, from 0 to 100.
	ScanScore *int `json:"scanScore"`
	// Items are a collection's or kit's item ids.
	Items []string `json:"items,omitempty"`
	// PageType is a page template's page type.
	PageType string `json:"pageType,omitempty"`
}

// Image is an image drawn by the API: its bytes and their content type,
// such as "image/svg+xml" or "image/png".
type Image struct {
	Data        []byte
	ContentType string
}

// Page is one page of a list.
type Page[T any] struct {
	Data   []T
	Total  int
	Limit  int
	Offset int
}

// HasMore reports whether the list goes on after this page.
func (p *Page[T]) HasMore() bool {
	return p.Offset+len(p.Data) < p.Total
}

// UnmarshalJSON reads {"data": […], "pagination": {…}}.
func (p *Page[T]) UnmarshalJSON(data []byte) error {
	var raw struct {
		Data       []T `json:"data"`
		Pagination struct {
			Total  int `json:"total"`
			Limit  int `json:"limit"`
			Offset int `json:"offset"`
		} `json:"pagination"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	*p = Page[T]{raw.Data, raw.Pagination.Total, raw.Pagination.Limit, raw.Pagination.Offset}
	return nil
}
