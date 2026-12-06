package qrdx

import (
	"encoding/json"
)

// Style is a QR code's design, as the QRdx editor saves it and the API
// takes it: the Style schema at https://qrdx.dev/openapi.json. Fields left
// empty take QRdx's defaults.
type Style struct {
	// Size is the drawing's width in pixels.
	Size *float64 `json:"size,omitempty"`

	BgColor  Paint `json:"bgColor,omitempty"`
	FgColor  Paint `json:"fgColor,omitempty"`
	EyeColor Paint `json:"eyeColor,omitempty"`
	DotColor Paint `json:"dotColor,omitempty"`
	// EyeColors colours each eye's frame and centre on its own.
	EyeColors *EyeColors `json:"eyeColors,omitempty"`
	// EyeGradient is "corner" (each eye gets the whole gradient) or "code"
	// (the eyes share the code's).
	EyeGradient string `json:"eyeGradient,omitempty"`

	// BodyPattern is the data modules' shape: "circle", "square", "rounded",
	// "diamond", "leaf" and the rest of the Style schema's list.
	BodyPattern string `json:"bodyPattern,omitempty"`
	// CornerEyePattern is the eyes' frame: "square", "rounded", "gear"…
	CornerEyePattern string `json:"cornerEyePattern,omitempty"`
	// CornerEyeDotPattern is the eyes' centre: "square", "rounded", "circle"…
	CornerEyeDotPattern string `json:"cornerEyeDotPattern,omitempty"`
	// EyeShapes shapes each eye on its own.
	EyeShapes *EyeShapes `json:"eyeShapes,omitempty"`
	// ModuleScale shrinks the data modules, from 0.5 to 1.
	ModuleScale *float64 `json:"moduleScale,omitempty"`

	// Level is the error correction level: "L", "M", "Q" or "H".
	Level string `json:"level,omitempty"`
	// AutoLevel raises the level when a logo needs it.
	AutoLevel *bool `json:"autoLevel,omitempty"`
	// Margin is the quiet zone, in modules.
	Margin *float64 `json:"margin,omitempty"`

	Frame *Frame `json:"frame,omitempty"`
	// Shape is the code's outline: "square", "circle" or "heart".
	Shape      string      `json:"shape,omitempty"`
	Silhouette *Silhouette `json:"silhouette,omitempty"`
	// BgRadius rounds the background's corners, from 0 to 0.5.
	BgRadius *float64 `json:"bgRadius,omitempty"`
	// Backdrop is a colour behind the background.
	Backdrop string  `json:"backdrop,omitempty"`
	Halo     *Halo   `json:"halo,omitempty"`
	Shadow   *Shadow `json:"shadow,omitempty"`
	// Finish is "flat", "gloss", "clay", "keycap", "studs" or "blocks".
	Finish string    `json:"finish,omitempty"`
	Art    *StyleArt `json:"art,omitempty"`

	ShowLogo *bool `json:"showLogo,omitempty"`
	// CustomLogo is a logo as an image URL or data: URL.
	CustomLogo  string       `json:"customLogo,omitempty"`
	LogoOptions *LogoOptions `json:"logoOptions,omitempty"`
	// LogoIcon is a brand logo by name, such as "github" or "github:white".
	// Codes and community items take it; [Client.Render] takes it as
	// [RenderParams].LogoIcon.
	LogoIcon string `json:"logoIcon,omitempty"`
	// LogoFileID is a logo you uploaded to the workspace. Codes take it;
	// [Client.Render] takes it as [RenderParams].LogoFileID.
	LogoFileID string `json:"logoFileId,omitempty"`
}

// UnmarshalJSON reads a style, with each colour field as its [Paint] type.
func (s *Style) UnmarshalJSON(data []byte) error {
	type plain Style
	var raw struct {
		plain
		BgColor  json.RawMessage `json:"bgColor"`
		FgColor  json.RawMessage `json:"fgColor"`
		EyeColor json.RawMessage `json:"eyeColor"`
		DotColor json.RawMessage `json:"dotColor"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	*s = Style(raw.plain)
	for _, field := range []struct {
		raw  json.RawMessage
		into *Paint
	}{
		{raw.BgColor, &s.BgColor},
		{raw.FgColor, &s.FgColor},
		{raw.EyeColor, &s.EyeColor},
		{raw.DotColor, &s.DotColor},
	} {
		paint, err := decodePaint(field.raw)
		if err != nil {
			return err
		}
		*field.into = paint
	}
	return nil
}

// EyeColors colours the three eyes one by one.
type EyeColors struct {
	TopLeft    *EyePaints `json:"topLeft,omitempty"`
	TopRight   *EyePaints `json:"topRight,omitempty"`
	BottomLeft *EyePaints `json:"bottomLeft,omitempty"`
}

// EyePaints is one eye's frame (Outer) and centre (Inner) colour.
type EyePaints struct {
	Outer Paint `json:"outer,omitempty"`
	Inner Paint `json:"inner,omitempty"`
}

// UnmarshalJSON reads both paints.
func (e *EyePaints) UnmarshalJSON(data []byte) error {
	var raw struct {
		Outer json.RawMessage `json:"outer"`
		Inner json.RawMessage `json:"inner"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	outer, err := decodePaint(raw.Outer)
	if err != nil {
		return err
	}
	inner, err := decodePaint(raw.Inner)
	if err != nil {
		return err
	}
	*e = EyePaints{Outer: outer, Inner: inner}
	return nil
}

// EyeShapes shapes the three eyes one by one.
type EyeShapes struct {
	TopLeft    *EyeShape `json:"topLeft,omitempty"`
	TopRight   *EyeShape `json:"topRight,omitempty"`
	BottomLeft *EyeShape `json:"bottomLeft,omitempty"`
}

// EyeShape is one eye's frame (a CornerEyePattern value) and centre (a
// CornerEyeDotPattern value).
type EyeShape struct {
	Outer string `json:"outer,omitempty"`
	Inner string `json:"inner,omitempty"`
}

// Frame puts the code on a frame: one of the built-in styles ("banner-bottom",
// "polaroid", "ticket"… in the Style schema's list), or "custom" with a
// frame spec in Spec.
type Frame struct {
	Style string `json:"style"`
	// Text is the frame's label, up to 24 characters.
	Text *string `json:"text,omitempty"`
	// Color is the frame's colour.
	Color string `json:"color,omitempty"`
	// TextColor is the label's colour.
	TextColor string `json:"textColor,omitempty"`
	// SecondaryText is a second label, on frames that have one.
	SecondaryText  *string `json:"secondaryText,omitempty"`
	SecondaryColor string  `json:"secondaryColor,omitempty"`
	// FontScale scales the labels, from 0.5 to 1.5.
	FontScale *float64 `json:"fontScale,omitempty"`
	// Spec is a custom frame's frame spec, as JSON: the FrameSpec schema at
	// https://qrdx.dev/openapi.json, with its own JSON Schema in the
	// repository's sdks/conformance/design.schema.json.
	Spec json.RawMessage `json:"spec,omitempty"`
}

// Silhouette shapes the code as a grid of cells.
type Silhouette struct {
	// Width and Height are the grid's size, from 8 to 64 cells.
	Width  int `json:"width"`
	Height int `json:"height"`
	// Cells is the grid row by row, "1" for a cell inside the shape and "0"
	// for one outside.
	Cells string `json:"cells"`
}

// MarshalJSON writes the silhouette with its type, "silhouette".
func (s Silhouette) MarshalJSON() ([]byte, error) {
	return json.Marshal(struct {
		Type   string `json:"type"`
		Width  int    `json:"width"`
		Height int    `json:"height"`
		Cells  string `json:"cells"`
	}{"silhouette", s.Width, s.Height, s.Cells})
}

// Halo is an outline around the code.
type Halo struct {
	Color string `json:"color,omitempty"`
	// Width is from 0.1 to 0.5.
	Width *float64 `json:"width,omitempty"`
}

// Shadow is a drop shadow under the code.
type Shadow struct {
	Color string `json:"color,omitempty"`
	// Opacity is from 0.1 to 1.
	Opacity *float64 `json:"opacity,omitempty"`
	// DX and DY offset the shadow, from -0.3 to 0.3 of the code's size.
	DX *float64 `json:"dx,omitempty"`
	DY *float64 `json:"dy,omitempty"`
}

// StyleArt draws a picture with the code's modules.
type StyleArt struct {
	// Mode is "logo" or "halftone".
	Mode  string    `json:"mode"`
	Image ArtBitmap `json:"image"`
	// Intensity is from 0 to 1.
	Intensity *float64 `json:"intensity,omitempty"`
	// Variant is "blend", "badge", "color" or "mono".
	Variant   string `json:"variant,omitempty"`
	MatchEyes *bool  `json:"matchEyes,omitempty"`
}

// ArtBitmap is the picture of a [StyleArt], up to 192 by 192 pixels.
type ArtBitmap struct {
	Width  int    `json:"width"`
	Height int    `json:"height"`
	Data   string `json:"data"`
}

// LogoOptions places and sizes the logo.
type LogoOptions struct {
	// Size is the logo's width as a share of the code's, from 0.1 to 0.3.
	Size *float64 `json:"size,omitempty"`
	// Padding is the clear space around it, in modules, from 0 to 2.
	Padding *float64 `json:"padding,omitempty"`
	// X and Y place its centre, from 0 to 1.
	X *float64 `json:"x,omitempty"`
	Y *float64 `json:"y,omitempty"`
	// Shape is "square", "rounded" or "circle".
	Shape string `json:"shape,omitempty"`
	// Plate is a colour drawn behind the logo.
	Plate string `json:"plate,omitempty"`
}
