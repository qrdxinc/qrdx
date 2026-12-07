package qrdx

import (
	"bytes"
	"encoding/json"
	"fmt"
)

// Paint is a colour field of a [Style]: a [Color], or a [SolidColor],
// [LinearGradient], [RadialGradient], [AngularGradient], [ImagePaint] or
// [PalettePaint]. A paint type this version doesn't know, read from the API,
// is an [UnknownPaint].
//
//	style.FgColor = qrdx.Color("#1d4ed8")
//	style.DotColor = qrdx.LinearGradient{Angle: qrdx.Ptr(45.0), Stops: []qrdx.GradientStop{
//		{Color: "#1d4ed8", Offset: 0},
//		{Color: "#9333ea", Offset: 100},
//	}}
type Paint interface {
	paint()
}

// Color is a plain CSS colour, such as "#0f172a".
type Color string

// SolidColor is one colour, written as a paint object.
type SolidColor struct {
	Color string
}

// GradientStop is a colour at an offset from 0 to 100.
type GradientStop struct {
	Color  string  `json:"color"`
	Offset float64 `json:"offset"`
}

// LinearGradient blends its stops along a line at Angle degrees (0 by default).
type LinearGradient struct {
	Stops []GradientStop
	Angle *float64
}

// RadialGradient blends its stops outwards from the centre.
type RadialGradient struct {
	Stops []GradientStop
}

// AngularGradient blends its stops around the centre, starting at Angle
// degrees (0 by default).
type AngularGradient struct {
	Stops []GradientStop
	Angle *float64
}

// ImagePaint fills with a picture: Src is a PNG, JPEG, WebP or GIF data: URL.
type ImagePaint struct {
	Src string
	// Fit is "cover" (the default), "contain" or "tile".
	Fit string
	// Scale is from 0.1 to 4 (1 by default).
	Scale *float64
	// Position is "center" (the default), "top-left", "top", "top-right",
	// "left", "right", "bottom-left", "bottom" or "bottom-right".
	Position string
	// Opacity is from 0 to 1 (1 by default).
	Opacity *float64
	// Underlay is a colour drawn under the picture.
	Underlay string
}

// PalettePaint colours the modules from 2 to 8 colours.
type PalettePaint struct {
	Colors []string
	// Mode is "groups", "modules", "rows" or "tones".
	Mode string
	// Seed picks the arrangement, from 0 to 999999.
	Seed *int
}

// UnknownPaint is a paint with a type this version doesn't know, kept as
// the API sent it so it is written back unchanged.
type UnknownPaint struct {
	Type string
	Raw  json.RawMessage
}

func (Color) paint()           {}
func (SolidColor) paint()      {}
func (LinearGradient) paint()  {}
func (RadialGradient) paint()  {}
func (AngularGradient) paint() {}
func (ImagePaint) paint()      {}
func (PalettePaint) paint()    {}
func (UnknownPaint) paint()    {}

// The paints' JSON shapes, with their type.
type (
	solidJSON struct {
		Type  string `json:"type"`
		Color string `json:"color"`
	}
	gradientJSON struct {
		Type  string         `json:"type"`
		Stops []GradientStop `json:"stops"`
		Angle *float64       `json:"angle,omitempty"`
	}
	imageJSON struct {
		Type     string   `json:"type"`
		Src      string   `json:"src"`
		Fit      string   `json:"fit,omitempty"`
		Scale    *float64 `json:"scale,omitempty"`
		Position string   `json:"position,omitempty"`
		Opacity  *float64 `json:"opacity,omitempty"`
		Underlay string   `json:"underlay,omitempty"`
	}
	paletteJSON struct {
		Type   string   `json:"type"`
		Colors []string `json:"colors"`
		Mode   string   `json:"mode,omitempty"`
		Seed   *int     `json:"seed,omitempty"`
	}
)

// MarshalJSON writes {"type": "solid", "color": …}.
func (p SolidColor) MarshalJSON() ([]byte, error) {
	return json.Marshal(solidJSON{"solid", p.Color})
}

// MarshalJSON writes {"type": "linear", "stops": […], "angle": …}.
func (p LinearGradient) MarshalJSON() ([]byte, error) {
	return json.Marshal(gradientJSON{"linear", p.Stops, p.Angle})
}

// MarshalJSON writes {"type": "radial", "stops": […]}.
func (p RadialGradient) MarshalJSON() ([]byte, error) {
	return json.Marshal(gradientJSON{"radial", p.Stops, nil})
}

// MarshalJSON writes {"type": "angular", "stops": […], "angle": …}.
func (p AngularGradient) MarshalJSON() ([]byte, error) {
	return json.Marshal(gradientJSON{"angular", p.Stops, p.Angle})
}

// MarshalJSON writes {"type": "image", "src": …}.
func (p ImagePaint) MarshalJSON() ([]byte, error) {
	return json.Marshal(imageJSON{"image", p.Src, p.Fit, p.Scale, p.Position, p.Opacity, p.Underlay})
}

// MarshalJSON writes {"type": "palette", "colors": […]}.
func (p PalettePaint) MarshalJSON() ([]byte, error) {
	return json.Marshal(paletteJSON{"palette", p.Colors, p.Mode, p.Seed})
}

// MarshalJSON writes the paint as the API sent it.
func (p UnknownPaint) MarshalJSON() ([]byte, error) {
	if len(p.Raw) == 0 {
		return nil, fmt.Errorf("qrdx: an UnknownPaint of type %q has no JSON", p.Type)
	}
	return p.Raw, nil
}

// decodePaint reads a colour field: a string or a paint object (nil for
// null or nothing).
func decodePaint(data json.RawMessage) (Paint, error) {
	data = bytes.TrimSpace(data)
	if len(data) == 0 || string(data) == "null" {
		return nil, nil
	}
	if data[0] == '"' {
		var color string
		err := json.Unmarshal(data, &color)
		return Color(color), err
	}
	var head struct {
		Type string `json:"type"`
	}
	if err := json.Unmarshal(data, &head); err != nil {
		return nil, fmt.Errorf("qrdx: reading a paint: %w", err)
	}
	switch head.Type {
	case "solid":
		var p solidJSON
		err := json.Unmarshal(data, &p)
		return SolidColor{p.Color}, err
	case "linear", "radial", "angular":
		var p gradientJSON
		if err := json.Unmarshal(data, &p); err != nil {
			return nil, err
		}
		switch head.Type {
		case "linear":
			return LinearGradient{p.Stops, p.Angle}, nil
		case "radial":
			return RadialGradient{p.Stops}, nil
		}
		return AngularGradient{p.Stops, p.Angle}, nil
	case "image":
		var p imageJSON
		err := json.Unmarshal(data, &p)
		return ImagePaint{p.Src, p.Fit, p.Scale, p.Position, p.Opacity, p.Underlay}, err
	case "palette":
		var p paletteJSON
		err := json.Unmarshal(data, &p)
		return PalettePaint{p.Colors, p.Mode, p.Seed}, err
	}
	return UnknownPaint{head.Type, append(json.RawMessage(nil), data...)}, nil
}
