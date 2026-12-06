package qrdx

import (
	"cmp"
	"context"
	"fmt"
	"net/http"
	"strconv"
)

// ImageFormat is a format [Client.Render] draws.
type ImageFormat string

// The QR image formats.
const (
	FormatSVG      ImageFormat = "svg"
	FormatPNG      ImageFormat = "png"
	FormatWebP     ImageFormat = "webp"
	FormatBMP      ImageFormat = "bmp"
	FormatICO      ImageFormat = "ico"
	FormatGIF      ImageFormat = "gif"
	FormatTIFF     ImageFormat = "tiff"
	FormatTIFFCMYK ImageFormat = "tiff-cmyk"
	FormatEPS      ImageFormat = "eps"
)

// RenderParams are the options of [Client.Render].
type RenderParams struct {
	// Style is the design. Fields it leaves out take the engine's defaults
	// (circle dots, gear eyes, circle centres, margin 0, level Q), as QRdx's
	// editor and its libraries draw a code; see APIDefaults.
	Style *Style
	// Format is the image format (SVG by default).
	Format ImageFormat
	// Size is the image's width in pixels, from 64 to 2048 (512 by default).
	Size int
	// Item draws a community frame or theme by id, such as
	// "frame:wifi-card". Style's fields win over the item's.
	Item string
	// Frame is a built-in frame style or an official frame's id.
	Frame string
	// FrameText is the frame's label.
	FrameText string
	// LogoIcon is a brand logo by name, such as "github".
	LogoIcon string
	// LogoFileID is a logo uploaded to the workspace. It's the only render
	// option that needs the client's API key.
	LogoFileID string
	// APIDefaults leaves the fields Style leaves out to GET /qr's own
	// defaults (square shapes, margin 4) instead of the engine's. With
	// Item set, the engine's defaults aren't filled in either, so the
	// item's design shows.
	APIDefaults bool
}

// What the engine draws when a design leaves these out; GET /qr's own
// defaults differ, so Render sends them to draw the same code.
var engineDefaults = Style{
	BodyPattern:         "circle",
	CornerEyePattern:    "gear",
	CornerEyeDotPattern: "circle",
	Margin:              Ptr(0.0),
	Level:               "Q",
}

// Render draws a QR code of data through the API (GET /qr), in any style
// and format. It sends no API key unless params.LogoFileID is set: the API
// limits renders by IP address.
func (c *Client) Render(ctx context.Context, data string, params *RenderParams) (*Image, error) {
	if data == "" {
		return nil, fmt.Errorf("qrdx: Render needs data to encode")
	}
	if params == nil {
		params = &RenderParams{}
	}
	style := Style{}
	if params.Style != nil {
		style = *params.Style
	}
	if !params.APIDefaults && params.Item == "" {
		style.BodyPattern = cmp.Or(style.BodyPattern, engineDefaults.BodyPattern)
		style.CornerEyePattern = cmp.Or(style.CornerEyePattern, engineDefaults.CornerEyePattern)
		style.CornerEyeDotPattern = cmp.Or(style.CornerEyeDotPattern, engineDefaults.CornerEyeDotPattern)
		style.Level = cmp.Or(style.Level, engineDefaults.Level)
		if style.Margin == nil {
			style.Margin = engineDefaults.Margin
		}
	}
	styleJSON := ""
	if encoded, err := marshal(style); err != nil {
		return nil, fmt.Errorf("qrdx: encoding the style: %w", err)
	} else if string(encoded) != "{}" {
		styleJSON = string(encoded)
	}
	size := ""
	if params.Size != 0 {
		size = strconv.Itoa(params.Size)
	}
	req := newRequest(http.MethodGet, "/qr")
	req.query = query(
		"data", data,
		"format", string(params.Format),
		"size", size,
		"style", styleJSON,
		"item", params.Item,
		"frame", params.Frame,
		"frameText", params.FrameText,
		"logoIcon", params.LogoIcon,
		"logoFileId", params.LogoFileID,
	)
	req.auth = authNone
	if params.LogoFileID != "" {
		// A logo you uploaded needs the workspace's key
		req.auth = authRequired
	}
	return getImage(ctx, c, req)
}

// Me returns the user the API key or token acts for (GET /me).
func (c *Client) Me(ctx context.Context) (*Profile, error) {
	return getData[Profile](ctx, c, newRequest(http.MethodGet, "/me"))
}

// getImage sends req and returns the image it answers with.
func getImage(ctx context.Context, c *Client, req *request) (*Image, error) {
	resp, err := c.do(ctx, req)
	if err != nil {
		return nil, err
	}
	contentType := resp.header.Get("Content-Type")
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	return &Image{Data: resp.body, ContentType: contentType}, nil
}
