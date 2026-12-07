package qrdx

import (
	"cmp"
	"context"
	"fmt"
	"iter"
	"net/http"
	"strconv"
	"time"
)

// BarcodeFormat is a barcode symbology.
type BarcodeFormat string

// The barcode formats.
const (
	BarcodeEAN13              BarcodeFormat = "ean13"
	BarcodeEAN8               BarcodeFormat = "ean8"
	BarcodeUPCA               BarcodeFormat = "upca"
	BarcodeUPCE               BarcodeFormat = "upce"
	BarcodeISBN               BarcodeFormat = "isbn"
	BarcodeISSN               BarcodeFormat = "issn"
	BarcodeISMN               BarcodeFormat = "ismn"
	BarcodeCode128            BarcodeFormat = "code128"
	BarcodeCode39             BarcodeFormat = "code39"
	BarcodeCode93             BarcodeFormat = "code93"
	BarcodeCodabar            BarcodeFormat = "codabar"
	BarcodeITF14              BarcodeFormat = "itf14"
	BarcodeGS1128             BarcodeFormat = "gs1-128"
	BarcodeGS1DataBar         BarcodeFormat = "gs1-databar"
	BarcodeGS1DataBarExpanded BarcodeFormat = "gs1-databar-expanded"
	BarcodeIntelligentMail    BarcodeFormat = "intelligent-mail"
	BarcodeDataMatrix         BarcodeFormat = "datamatrix"
	BarcodePDF417             BarcodeFormat = "pdf417"
	BarcodeAztec              BarcodeFormat = "aztec"
	BarcodeMicroQR            BarcodeFormat = "microqr"
	BarcodeRMQR               BarcodeFormat = "rmqr"
	BarcodeMaxiCode           BarcodeFormat = "maxicode"
	BarcodeDotCode            BarcodeFormat = "dotcode"
)

// BarcodeImageType is a barcode image's file type.
type BarcodeImageType string

// The barcode image types.
const (
	BarcodePNG  BarcodeImageType = "png"
	BarcodeJPG  BarcodeImageType = "jpg"
	BarcodeWebP BarcodeImageType = "webp"
	BarcodeAVIF BarcodeImageType = "avif"
	BarcodeBMP  BarcodeImageType = "bmp"
	BarcodeSVG  BarcodeImageType = "svg"
	BarcodePDF  BarcodeImageType = "pdf"
	BarcodeEPS  BarcodeImageType = "eps"
)

// BarcodeRenderParams describe a barcode image.
type BarcodeRenderParams struct {
	Format BarcodeFormat
	// Data is what the barcode encodes, up to 1,000 characters.
	Data string
	// Type is the file type (SVG by default).
	Type BarcodeImageType
	// FG and BG are the bars' and background's colours, as #rrggbb.
	FG string
	BG string
	// Scale is from 1 to 10.
	Scale int
	// Height is the bars' height in millimetres, from 5 to 60.
	Height float64
	// QuietZone is the margin, from 0 to 20.
	QuietZone *int
	// Text shows the human-readable text under linear barcodes.
	Text *bool
	// Rotate is 0, 90, 180 or 270 degrees.
	Rotate *int
}

func (p *BarcodeRenderParams) check() error {
	if p.Format == "" || p.Data == "" {
		return fmt.Errorf("qrdx: a barcode needs a Format and Data")
	}
	return nil
}

// BarcodesService draws barcodes and manages saved ones: client.Barcodes.
type BarcodesService struct{ c *Client }

// Render draws a barcode (GET /barcode). It sends no API key: the API
// limits barcode images by IP address.
func (s *BarcodesService) Render(ctx context.Context, params BarcodeRenderParams) (*Image, error) {
	if err := params.check(); err != nil {
		return nil, err
	}
	req := newRequest(http.MethodGet, "/barcode")
	req.query = query(
		"format", string(params.Format),
		"data", params.Data,
		"type", string(params.Type),
		"fg", params.FG,
		"bg", params.BG,
		"scale", count(params.Scale),
		"height", number(params.Height),
		"quietZone", optionalInt(params.QuietZone),
		"text", optionalBool(params.Text),
		"rotate", optionalInt(params.Rotate),
	)
	req.auth = authNone
	return getImage(ctx, s.c, req)
}

// RenderPost draws the same barcode as [BarcodesService.Render] with POST
// /barcode, which keeps Data out of URLs and logs, and isn't cached.
func (s *BarcodesService) RenderPost(ctx context.Context, params BarcodeRenderParams) (*Image, error) {
	if err := params.check(); err != nil {
		return nil, err
	}
	req := newRequest(http.MethodPost, "/barcode")
	req.body = struct {
		Format    BarcodeFormat    `json:"format"`
		Data      string           `json:"data"`
		Type      BarcodeImageType `json:"type,omitempty"`
		FG        string           `json:"fg,omitempty"`
		BG        string           `json:"bg,omitempty"`
		Scale     int              `json:"scale,omitempty"`
		Height    float64          `json:"height,omitempty"`
		QuietZone *int             `json:"quietZone,omitempty"`
		Text      *bool            `json:"text,omitempty"`
		Rotate    *int             `json:"rotate,omitempty"`
	}{params.Format, params.Data, params.Type, params.FG, params.BG, params.Scale, params.Height, params.QuietZone, params.Text, params.Rotate}
	req.auth = authNone
	// Drawing has no side effects
	req.retrySafe = true
	return getImage(ctx, s.c, req)
}

// Barcode is a saved barcode.
type Barcode struct {
	ID    string  `json:"id"`
	Title *string `json:"title"`
	// Format is the symbology; FormatLabel its name for people ("EAN-13").
	Format      BarcodeFormat  `json:"format"`
	FormatLabel string         `json:"formatLabel"`
	Value       string         `json:"value"`
	Options     BarcodeOptions `json:"options"`
	FolderID    *string        `json:"folderId"`
	// ImageURL is the barcode's image (GET /barcodes/{id}/image).
	ImageURL  string    `json:"imageUrl"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
	// DeletedAt is set while the barcode is in the trash.
	DeletedAt      *time.Time `json:"deletedAt"`
	OrganizationID *string    `json:"organizationId"`
}

// BarcodeOptions is a saved barcode's look.
type BarcodeOptions struct {
	Foreground  string  `json:"foreground"`
	Background  string  `json:"background"`
	ShowText    bool    `json:"showText"`
	BarHeightMM float64 `json:"barHeightMm"`
	QuietZone   int     `json:"quietZone"`
	Scale       int     `json:"scale"`
	Rotation    int     `json:"rotation"`
}

// BarcodeOptionsInput sets a saved barcode's look; fields left empty keep
// their defaults.
type BarcodeOptionsInput struct {
	Foreground string `json:"foreground,omitempty"`
	Background string `json:"background,omitempty"`
	ShowText   *bool  `json:"showText,omitempty"`
	// BarHeightMM is from 5 to 60.
	BarHeightMM *float64 `json:"barHeightMm,omitempty"`
	// QuietZone is from 0 to 20.
	QuietZone *int `json:"quietZone,omitempty"`
	// Scale is from 1 to 10.
	Scale *int `json:"scale,omitempty"`
	// Rotation is 0, 90, 180 or 270.
	Rotation *int `json:"rotation,omitempty"`
}

// BarcodeInput is a barcode to save.
type BarcodeInput struct {
	Format   BarcodeFormat        `json:"format"`
	Value    string               `json:"value"`
	Title    string               `json:"title,omitempty"`
	Options  *BarcodeOptionsInput `json:"options,omitempty"`
	FolderID string               `json:"folderId,omitempty"`
}

// BarcodeUpdate changes a saved barcode: only the fields that are set are
// sent.
type BarcodeUpdate struct {
	// Title: [Set] a new one, or [Clear] it.
	Title   Nullable[string]     `json:"title,omitzero"`
	Format  BarcodeFormat        `json:"format,omitempty"`
	Value   string               `json:"value,omitempty"`
	Options *BarcodeOptionsInput `json:"options,omitempty"`
	// FolderID: [Set] a folder, or [Clear] to take it out of its folder.
	FolderID Nullable[string] `json:"folderId,omitzero"`
}

// BarcodeListParams filters a list of saved barcodes.
type BarcodeListParams struct {
	// Status is "active" (the default) or "trash".
	Status string
	Q      string
	Format BarcodeFormat
	// FolderID lists one folder's barcodes.
	FolderID string
	// Limit is the page size, from 1 to 100 (50 by default; All uses 100).
	Limit  int
	Offset int
}

// List returns one page of saved barcodes (GET /barcodes).
func (s *BarcodesService) List(ctx context.Context, params *BarcodeListParams) (*Page[Barcode], error) {
	if params == nil {
		params = &BarcodeListParams{}
	}
	req := newRequest(http.MethodGet, "/barcodes")
	req.query = query(
		"status", params.Status,
		"q", params.Q,
		"format", string(params.Format),
		"folderId", params.FolderID,
		"limit", count(params.Limit),
		"offset", count(params.Offset),
	)
	return getPage[Barcode](ctx, s.c, req)
}

// All returns every saved barcode, page by page, starting at params.Offset.
func (s *BarcodesService) All(ctx context.Context, params *BarcodeListParams) iter.Seq2[Barcode, error] {
	p := BarcodeListParams{}
	if params != nil {
		p = *params
	}
	p.Limit = cmp.Or(p.Limit, 100)
	return pages(func(offset int) (*Page[Barcode], error) {
		p.Offset = offset
		return s.List(ctx, &p)
	}, p.Offset)
}

// Create saves a barcode (POST /barcodes). It isn't retried after a
// server error, which could save it twice.
func (s *BarcodesService) Create(ctx context.Context, barcode BarcodeInput) (*Barcode, error) {
	req := newRequest(http.MethodPost, "/barcodes")
	req.body = barcode
	return getData[Barcode](ctx, s.c, req)
}

// Get returns a saved barcode (GET /barcodes/{id}).
func (s *BarcodesService) Get(ctx context.Context, id string) (*Barcode, error) {
	escaped, err := pathID("the barcode id", id)
	if err != nil {
		return nil, err
	}
	return getData[Barcode](ctx, s.c, newRequest(http.MethodGet, "/barcodes/"+escaped))
}

// Update changes a saved barcode (PATCH /barcodes/{id}).
func (s *BarcodesService) Update(ctx context.Context, id string, update BarcodeUpdate) (*Barcode, error) {
	escaped, err := pathID("the barcode id", id)
	if err != nil {
		return nil, err
	}
	req := newRequest(http.MethodPatch, "/barcodes/"+escaped)
	if req.body, err = nonEmpty(update); err != nil {
		return nil, err
	}
	return getData[Barcode](ctx, s.c, req)
}

// Delete moves a saved barcode to the trash (DELETE /barcodes/{id}).
func (s *BarcodesService) Delete(ctx context.Context, id string) (*Deleted, error) {
	escaped, err := pathID("the barcode id", id)
	if err != nil {
		return nil, err
	}
	return getData[Deleted](ctx, s.c, newRequest(http.MethodDelete, "/barcodes/"+escaped))
}

// BarcodeImageParams pick a saved barcode's image file.
type BarcodeImageParams struct {
	// Type is the file type (SVG by default).
	Type BarcodeImageType
	// Scale is from 1 to 10.
	Scale int
}

// Image returns a saved barcode's image (GET /barcodes/{id}/image).
func (s *BarcodesService) Image(ctx context.Context, id string, params *BarcodeImageParams) (*Image, error) {
	escaped, err := pathID("the barcode id", id)
	if err != nil {
		return nil, err
	}
	if params == nil {
		params = &BarcodeImageParams{}
	}
	req := newRequest(http.MethodGet, "/barcodes/"+escaped+"/image")
	req.query = query("type", string(params.Type), "scale", count(params.Scale))
	return getImage(ctx, s.c, req)
}

func number(f float64) string {
	if f == 0 {
		return ""
	}
	return strconv.FormatFloat(f, 'f', -1, 64)
}

func optionalInt(n *int) string {
	if n == nil {
		return ""
	}
	return strconv.Itoa(*n)
}

func optionalBool(b *bool) string {
	if b == nil {
		return ""
	}
	return strconv.FormatBool(*b)
}
