// The API's enumerations as string-valued structs. Any string is accepted, so a
// value the API adds later still reads and writes; the static properties are
// the values in apps/app/public/openapi.json (ModelsTests checks they match).
using System.Text.Json.Serialization;
using Qrdx.Json;

namespace Qrdx;

/// <summary>A dot pattern: how the code's modules are drawn (<c>bodyPattern</c>).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct BodyPattern(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>circle</c></summary>
    public static BodyPattern Circle { get; } = new("circle");

    /// <summary><c>circle-large</c></summary>
    public static BodyPattern CircleLarge { get; } = new("circle-large");

    /// <summary><c>square</c></summary>
    public static BodyPattern Square { get; } = new("square");

    /// <summary><c>diamond</c></summary>
    public static BodyPattern Diamond { get; } = new("diamond");

    /// <summary><c>circle-mixed</c></summary>
    public static BodyPattern CircleMixed { get; } = new("circle-mixed");

    /// <summary><c>pacman</c></summary>
    public static BodyPattern Pacman { get; } = new("pacman");

    /// <summary><c>rounded</c></summary>
    public static BodyPattern Rounded { get; } = new("rounded");

    /// <summary><c>small-square</c></summary>
    public static BodyPattern SmallSquare { get; } = new("small-square");

    /// <summary><c>vertical-line</c></summary>
    public static BodyPattern VerticalLine { get; } = new("vertical-line");

    /// <summary><c>horizontal-line</c></summary>
    public static BodyPattern HorizontalLine { get; } = new("horizontal-line");

    /// <summary><c>liquid</c></summary>
    public static BodyPattern Liquid { get; } = new("liquid");

    /// <summary><c>liquid-horizontal</c></summary>
    public static BodyPattern LiquidHorizontal { get; } = new("liquid-horizontal");

    /// <summary><c>liquid-vertical</c></summary>
    public static BodyPattern LiquidVertical { get; } = new("liquid-vertical");

    /// <summary><c>classy</c></summary>
    public static BodyPattern Classy { get; } = new("classy");

    /// <summary><c>classy-rounded</c></summary>
    public static BodyPattern ClassyRounded { get; } = new("classy-rounded");

    /// <summary><c>leaf</c></summary>
    public static BodyPattern Leaf { get; } = new("leaf");

    /// <summary><c>plus</c></summary>
    public static BodyPattern Plus { get; } = new("plus");

    /// <summary><c>hexagon</c></summary>
    public static BodyPattern Hexagon { get; } = new("hexagon");

    /// <summary><c>star</c></summary>
    public static BodyPattern Star { get; } = new("star");

    /// <summary><c>heart</c></summary>
    public static BodyPattern Heart { get; } = new("heart");

    /// <summary><c>random-dots</c></summary>
    public static BodyPattern RandomDots { get; } = new("random-dots");

    /// <summary><c>mosaic</c></summary>
    public static BodyPattern Mosaic { get; } = new("mosaic");

    /// <summary><c>octagon</c></summary>
    public static BodyPattern Octagon { get; } = new("octagon");

    /// <summary><c>stitch</c></summary>
    public static BodyPattern Stitch { get; } = new("stitch");

    /// <summary><c>pixel</c></summary>
    public static BodyPattern Pixel { get; } = new("pixel");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator BodyPattern(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<BodyPattern>(text => new(text), value => value.Value);
}

/// <summary>The shape of the three corner eyes' outer rings (<c>cornerEyePattern</c>).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct CornerEyePattern(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>square</c></summary>
    public static CornerEyePattern Square { get; } = new("square");

    /// <summary><c>rounded</c></summary>
    public static CornerEyePattern Rounded { get; } = new("rounded");

    /// <summary><c>gear</c></summary>
    public static CornerEyePattern Gear { get; } = new("gear");

    /// <summary><c>circle</c></summary>
    public static CornerEyePattern Circle { get; } = new("circle");

    /// <summary><c>diya</c></summary>
    public static CornerEyePattern Diya { get; } = new("diya");

    /// <summary><c>extra-rounded</c></summary>
    public static CornerEyePattern ExtraRounded { get; } = new("extra-rounded");

    /// <summary><c>message</c></summary>
    public static CornerEyePattern Message { get; } = new("message");

    /// <summary><c>pointy</c></summary>
    public static CornerEyePattern Pointy { get; } = new("pointy");

    /// <summary><c>leaf</c></summary>
    public static CornerEyePattern Leaf { get; } = new("leaf");

    /// <summary><c>drop</c></summary>
    public static CornerEyePattern Drop { get; } = new("drop");

    /// <summary><c>octagon</c></summary>
    public static CornerEyePattern Octagon { get; } = new("octagon");

    /// <summary><c>bevel</c></summary>
    public static CornerEyePattern Bevel { get; } = new("bevel");

    /// <summary><c>squircle</c></summary>
    public static CornerEyePattern Squircle { get; } = new("squircle");

    /// <summary><c>cushion</c></summary>
    public static CornerEyePattern Cushion { get; } = new("cushion");

    /// <summary><c>shield</c></summary>
    public static CornerEyePattern Shield { get; } = new("shield");

    /// <summary><c>petal</c></summary>
    public static CornerEyePattern Petal { get; } = new("petal");

    /// <summary><c>leaf-reverse</c></summary>
    public static CornerEyePattern LeafReverse { get; } = new("leaf-reverse");

    /// <summary><c>porthole</c></summary>
    public static CornerEyePattern Porthole { get; } = new("porthole");

    /// <summary><c>notch</c></summary>
    public static CornerEyePattern Notch { get; } = new("notch");

    /// <summary><c>plus</c></summary>
    public static CornerEyePattern Plus { get; } = new("plus");

    /// <summary><c>bud</c></summary>
    public static CornerEyePattern Bud { get; } = new("bud");

    /// <summary><c>bowl</c></summary>
    public static CornerEyePattern Bowl { get; } = new("bowl");

    /// <summary><c>curly</c></summary>
    public static CornerEyePattern Curly { get; } = new("curly");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator CornerEyePattern(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<CornerEyePattern>(text => new(text), value => value.Value);
}

/// <summary>The shape of the eyes' centres (<c>cornerEyeDotPattern</c>).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct CornerEyeDotPattern(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>square</c></summary>
    public static CornerEyeDotPattern Square { get; } = new("square");

    /// <summary><c>rounded</c></summary>
    public static CornerEyeDotPattern Rounded { get; } = new("rounded");

    /// <summary><c>circle</c></summary>
    public static CornerEyeDotPattern Circle { get; } = new("circle");

    /// <summary><c>message</c></summary>
    public static CornerEyeDotPattern Message { get; } = new("message");

    /// <summary><c>message-reverse</c></summary>
    public static CornerEyeDotPattern MessageReverse { get; } = new("message-reverse");

    /// <summary><c>diya</c></summary>
    public static CornerEyeDotPattern Diya { get; } = new("diya");

    /// <summary><c>diya-reverse</c></summary>
    public static CornerEyeDotPattern DiyaReverse { get; } = new("diya-reverse");

    /// <summary><c>rounded-triangle</c></summary>
    public static CornerEyeDotPattern RoundedTriangle { get; } = new("rounded-triangle");

    /// <summary><c>leaf</c></summary>
    public static CornerEyeDotPattern Leaf { get; } = new("leaf");

    /// <summary><c>drop</c></summary>
    public static CornerEyeDotPattern Drop { get; } = new("drop");

    /// <summary><c>plus</c></summary>
    public static CornerEyeDotPattern Plus { get; } = new("plus");

    /// <summary><c>cross-rounded</c></summary>
    public static CornerEyeDotPattern CrossRounded { get; } = new("cross-rounded");

    /// <summary><c>hexagon</c></summary>
    public static CornerEyeDotPattern Hexagon { get; } = new("hexagon");

    /// <summary><c>octagon</c></summary>
    public static CornerEyeDotPattern Octagon { get; } = new("octagon");

    /// <summary><c>flower</c></summary>
    public static CornerEyeDotPattern Flower { get; } = new("flower");

    /// <summary><c>heart</c></summary>
    public static CornerEyeDotPattern Heart { get; } = new("heart");

    /// <summary><c>squircle</c></summary>
    public static CornerEyeDotPattern Squircle { get; } = new("squircle");

    /// <summary><c>dots</c></summary>
    public static CornerEyeDotPattern Dots { get; } = new("dots");

    /// <summary><c>extra-rounded</c></summary>
    public static CornerEyeDotPattern ExtraRounded { get; } = new("extra-rounded");

    /// <summary><c>leaf-reverse</c></summary>
    public static CornerEyeDotPattern LeafReverse { get; } = new("leaf-reverse");

    /// <summary><c>drop-reverse</c></summary>
    public static CornerEyeDotPattern DropReverse { get; } = new("drop-reverse");

    /// <summary><c>cushion</c></summary>
    public static CornerEyeDotPattern Cushion { get; } = new("cushion");

    /// <summary><c>diamond</c></summary>
    public static CornerEyeDotPattern Diamond { get; } = new("diamond");

    /// <summary><c>star</c></summary>
    public static CornerEyeDotPattern Star { get; } = new("star");

    /// <summary><c>banner</c></summary>
    public static CornerEyeDotPattern Banner { get; } = new("banner");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator CornerEyeDotPattern(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<CornerEyeDotPattern>(text => new(text), value => value.Value);
}

/// <summary>How much of a code can be damaged and still scan: about 7% (L), 15% (M), 25% (Q) or 30% (H).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ErrorCorrectionLevel(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>L</c></summary>
    public static ErrorCorrectionLevel L { get; } = new("L");

    /// <summary><c>M</c></summary>
    public static ErrorCorrectionLevel M { get; } = new("M");

    /// <summary><c>Q</c></summary>
    public static ErrorCorrectionLevel Q { get; } = new("Q");

    /// <summary><c>H</c></summary>
    public static ErrorCorrectionLevel H { get; } = new("H");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ErrorCorrectionLevel(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ErrorCorrectionLevel>(text => new(text), value => value.Value);
}

/// <summary>A built-in frame around the code, or <see cref="Custom"/> with a frame spec.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct FrameStyle(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>none</c></summary>
    public static FrameStyle None { get; } = new("none");

    /// <summary><c>banner-bottom</c></summary>
    public static FrameStyle BannerBottom { get; } = new("banner-bottom");

    /// <summary><c>banner-top</c></summary>
    public static FrameStyle BannerTop { get; } = new("banner-top");

    /// <summary><c>border</c></summary>
    public static FrameStyle Border { get; } = new("border");

    /// <summary><c>rounded-border</c></summary>
    public static FrameStyle RoundedBorder { get; } = new("rounded-border");

    /// <summary><c>speech-bubble</c></summary>
    public static FrameStyle SpeechBubble { get; } = new("speech-bubble");

    /// <summary><c>banner-top-bottom</c></summary>
    public static FrameStyle BannerTopBottom { get; } = new("banner-top-bottom");

    /// <summary><c>speech-bubble-top</c></summary>
    public static FrameStyle SpeechBubbleTop { get; } = new("speech-bubble-top");

    /// <summary><c>chat-bubble</c></summary>
    public static FrameStyle ChatBubble { get; } = new("chat-bubble");

    /// <summary><c>circle</c></summary>
    public static FrameStyle Circle { get; } = new("circle");

    /// <summary><c>polaroid</c></summary>
    public static FrameStyle Polaroid { get; } = new("polaroid");

    /// <summary><c>phone</c></summary>
    public static FrameStyle Phone { get; } = new("phone");

    /// <summary><c>ticket</c></summary>
    public static FrameStyle Ticket { get; } = new("ticket");

    /// <summary><c>badge</c></summary>
    public static FrameStyle Badge { get; } = new("badge");

    /// <summary><c>envelope</c></summary>
    public static FrameStyle Envelope { get; } = new("envelope");

    /// <summary><c>tag</c></summary>
    public static FrameStyle Tag { get; } = new("tag");

    /// <summary><c>menu-card</c></summary>
    public static FrameStyle MenuCard { get; } = new("menu-card");

    /// <summary><c>sticker</c></summary>
    public static FrameStyle Sticker { get; } = new("sticker");

    /// <summary><c>gradient-border</c></summary>
    public static FrameStyle GradientBorder { get; } = new("gradient-border");

    /// <summary><c>focus</c></summary>
    public static FrameStyle Focus { get; } = new("focus");

    /// <summary><c>arrow</c></summary>
    public static FrameStyle Arrow { get; } = new("arrow");

    /// <summary><c>standard-box</c></summary>
    public static FrameStyle StandardBox { get; } = new("standard-box");

    /// <summary><c>square-border</c></summary>
    public static FrameStyle SquareBorder { get; } = new("square-border");

    /// <summary><c>striked-box</c></summary>
    public static FrameStyle StrikedBox { get; } = new("striked-box");

    /// <summary><c>pumpkin</c></summary>
    public static FrameStyle Pumpkin { get; } = new("pumpkin");

    /// <summary><c>dot-ring</c></summary>
    public static FrameStyle DotRing { get; } = new("dot-ring");

    /// <summary><c>custom</c></summary>
    public static FrameStyle Custom { get; } = new("custom");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator FrameStyle(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<FrameStyle>(text => new(text), value => value.Value);
}

/// <summary>The outline of the whole code (<c>shape</c>).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct CodeShape(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>square</c></summary>
    public static CodeShape Square { get; } = new("square");

    /// <summary><c>circle</c></summary>
    public static CodeShape Circle { get; } = new("circle");

    /// <summary><c>heart</c></summary>
    public static CodeShape Heart { get; } = new("heart");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator CodeShape(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<CodeShape>(text => new(text), value => value.Value);
}

/// <summary>Whether a gradient on the eyes runs per eye or across the whole code (<c>eyeGradient</c>).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct EyeGradient(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>corner</c></summary>
    public static EyeGradient Corner { get; } = new("corner");

    /// <summary><c>code</c></summary>
    public static EyeGradient Code { get; } = new("code");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator EyeGradient(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<EyeGradient>(text => new(text), value => value.Value);
}

/// <summary>A 3D finish, drawn by the API (<c>finish</c>).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct Finish(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>flat</c></summary>
    public static Finish Flat { get; } = new("flat");

    /// <summary><c>gloss</c></summary>
    public static Finish Gloss { get; } = new("gloss");

    /// <summary><c>clay</c></summary>
    public static Finish Clay { get; } = new("clay");

    /// <summary><c>keycap</c></summary>
    public static Finish Keycap { get; } = new("keycap");

    /// <summary><c>studs</c></summary>
    public static Finish Studs { get; } = new("studs");

    /// <summary><c>blocks</c></summary>
    public static Finish Blocks { get; } = new("blocks");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator Finish(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<Finish>(text => new(text), value => value.Value);
}

/// <summary>The shape a logo is cut to (<c>logoOptions.shape</c>).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct LogoShape(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>square</c></summary>
    public static LogoShape Square { get; } = new("square");

    /// <summary><c>rounded</c></summary>
    public static LogoShape Rounded { get; } = new("rounded");

    /// <summary><c>circle</c></summary>
    public static LogoShape Circle { get; } = new("circle");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator LogoShape(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<LogoShape>(text => new(text), value => value.Value);
}

/// <summary>How <see cref="StyleArt"/> puts an image into the code.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct StyleArtMode(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>logo</c></summary>
    public static StyleArtMode Logo { get; } = new("logo");

    /// <summary><c>halftone</c></summary>
    public static StyleArtMode Halftone { get; } = new("halftone");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator StyleArtMode(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<StyleArtMode>(text => new(text), value => value.Value);
}

/// <summary>The look of <see cref="StyleArt"/>.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct StyleArtVariant(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>blend</c></summary>
    public static StyleArtVariant Blend { get; } = new("blend");

    /// <summary><c>badge</c></summary>
    public static StyleArtVariant Badge { get; } = new("badge");

    /// <summary><c>color</c></summary>
    public static StyleArtVariant Color { get; } = new("color");

    /// <summary><c>mono</c></summary>
    public static StyleArtVariant Mono { get; } = new("mono");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator StyleArtVariant(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<StyleArtVariant>(text => new(text), value => value.Value);
}

/// <summary>How an <see cref="ImagePaint"/> fills the area it paints.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ImageFit(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>cover</c></summary>
    public static ImageFit Cover { get; } = new("cover");

    /// <summary><c>contain</c></summary>
    public static ImageFit Contain { get; } = new("contain");

    /// <summary><c>tile</c></summary>
    public static ImageFit Tile { get; } = new("tile");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ImageFit(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ImageFit>(text => new(text), value => value.Value);
}

/// <summary>Where an <see cref="ImagePaint"/> is anchored.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ImagePosition(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>top-left</c></summary>
    public static ImagePosition TopLeft { get; } = new("top-left");

    /// <summary><c>top</c></summary>
    public static ImagePosition Top { get; } = new("top");

    /// <summary><c>top-right</c></summary>
    public static ImagePosition TopRight { get; } = new("top-right");

    /// <summary><c>left</c></summary>
    public static ImagePosition Left { get; } = new("left");

    /// <summary><c>center</c></summary>
    public static ImagePosition Center { get; } = new("center");

    /// <summary><c>right</c></summary>
    public static ImagePosition Right { get; } = new("right");

    /// <summary><c>bottom-left</c></summary>
    public static ImagePosition BottomLeft { get; } = new("bottom-left");

    /// <summary><c>bottom</c></summary>
    public static ImagePosition Bottom { get; } = new("bottom");

    /// <summary><c>bottom-right</c></summary>
    public static ImagePosition BottomRight { get; } = new("bottom-right");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ImagePosition(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ImagePosition>(text => new(text), value => value.Value);
}

/// <summary>How a <see cref="PalettePaint"/> spreads its colours over the modules.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct PaletteMode(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>groups</c></summary>
    public static PaletteMode Groups { get; } = new("groups");

    /// <summary><c>modules</c></summary>
    public static PaletteMode Modules { get; } = new("modules");

    /// <summary><c>rows</c></summary>
    public static PaletteMode Rows { get; } = new("rows");

    /// <summary><c>tones</c></summary>
    public static PaletteMode Tones { get; } = new("tones");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator PaletteMode(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<PaletteMode>(text => new(text), value => value.Value);
}

/// <summary>The image format <c>GET /qr</c> answers with.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct QrImageFormat(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>svg</c></summary>
    public static QrImageFormat Svg { get; } = new("svg");

    /// <summary><c>png</c></summary>
    public static QrImageFormat Png { get; } = new("png");

    /// <summary><c>webp</c></summary>
    public static QrImageFormat Webp { get; } = new("webp");

    /// <summary><c>bmp</c></summary>
    public static QrImageFormat Bmp { get; } = new("bmp");

    /// <summary><c>ico</c></summary>
    public static QrImageFormat Ico { get; } = new("ico");

    /// <summary><c>gif</c></summary>
    public static QrImageFormat Gif { get; } = new("gif");

    /// <summary><c>tiff</c></summary>
    public static QrImageFormat Tiff { get; } = new("tiff");

    /// <summary><c>tiff-cmyk</c></summary>
    public static QrImageFormat TiffCmyk { get; } = new("tiff-cmyk");

    /// <summary><c>eps</c></summary>
    public static QrImageFormat Eps { get; } = new("eps");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator QrImageFormat(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<QrImageFormat>(text => new(text), value => value.Value);
}

/// <summary>A dynamic code's status.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct CodeStatus(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>active</c></summary>
    public static CodeStatus Active { get; } = new("active");

    /// <summary><c>archived</c></summary>
    public static CodeStatus Archived { get; } = new("archived");

    /// <summary><c>disabled</c></summary>
    public static CodeStatus Disabled { get; } = new("disabled");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator CodeStatus(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<CodeStatus>(text => new(text), value => value.Value);
}

/// <summary>What a dynamic code opens: a redirect to its destination, or a hosted page.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct CodeKind(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>redirect</c></summary>
    public static CodeKind Redirect { get; } = new("redirect");

    /// <summary><c>page</c></summary>
    public static CodeKind Page { get; } = new("page");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator CodeKind(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<CodeKind>(text => new(text), value => value.Value);
}

/// <summary>Which codes <see cref="CodesService.ListAsync"/> lists.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct CodeListStatus(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>active</c></summary>
    public static CodeListStatus Active { get; } = new("active");

    /// <summary><c>archived</c></summary>
    public static CodeListStatus Archived { get; } = new("archived");

    /// <summary><c>all</c></summary>
    public static CodeListStatus All { get; } = new("all");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator CodeListStatus(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<CodeListStatus>(text => new(text), value => value.Value);
}

/// <summary>The days scan analytics cover, ending today (UTC).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ScanRange(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>7d</c></summary>
    public static ScanRange Last7Days { get; } = new("7d");

    /// <summary><c>30d</c></summary>
    public static ScanRange Last30Days { get; } = new("30d");

    /// <summary><c>90d</c></summary>
    public static ScanRange Last90Days { get; } = new("90d");

    /// <summary><c>365d</c></summary>
    public static ScanRange LastYear { get; } = new("365d");

    /// <summary><c>1095d</c></summary>
    public static ScanRange Last3Years { get; } = new("1095d");

    /// <summary><c>all</c></summary>
    public static ScanRange All { get; } = new("all");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ScanRange(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ScanRange>(text => new(text), value => value.Value);
}

/// <summary>The step of a scan series.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ScanInterval(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>day</c></summary>
    public static ScanInterval Day { get; } = new("day");

    /// <summary><c>week</c></summary>
    public static ScanInterval Week { get; } = new("week");

    /// <summary><c>month</c></summary>
    public static ScanInterval Month { get; } = new("month");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ScanInterval(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ScanInterval>(text => new(text), value => value.Value);
}

/// <summary>The kind of device that scanned.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct DeviceType(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>mobile</c></summary>
    public static DeviceType Mobile { get; } = new("mobile");

    /// <summary><c>tablet</c></summary>
    public static DeviceType Tablet { get; } = new("tablet");

    /// <summary><c>desktop</c></summary>
    public static DeviceType Desktop { get; } = new("desktop");

    /// <summary><c>other</c></summary>
    public static DeviceType Other { get; } = new("other");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator DeviceType(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<DeviceType>(text => new(text), value => value.Value);
}

/// <summary>Whether a visit came from the QR code or from an NFC tag (the code's <c>nfcLink</c>).</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ScanSource(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>qr</c></summary>
    public static ScanSource Qr { get; } = new("qr");

    /// <summary><c>nfc</c></summary>
    public static ScanSource Nfc { get; } = new("nfc");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ScanSource(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ScanSource>(text => new(text), value => value.Value);
}

/// <summary>Where a scan's location came from: the scanner's GPS (shared by choice) or the IP address.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct LocationSource(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>gps</c></summary>
    public static LocationSource Gps { get; } = new("gps");

    /// <summary><c>ip</c></summary>
    public static LocationSource Ip { get; } = new("ip");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator LocationSource(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<LocationSource>(text => new(text), value => value.Value);
}

/// <summary>An event a webhook can subscribe to.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct HookEvent(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>scan.created</c></summary>
    public static HookEvent ScanCreated { get; } = new("scan.created");

    /// <summary><c>scan.milestone</c></summary>
    public static HookEvent ScanMilestone { get; } = new("scan.milestone");

    /// <summary><c>code.created</c></summary>
    public static HookEvent CodeCreated { get; } = new("code.created");

    /// <summary><c>code.updated</c></summary>
    public static HookEvent CodeUpdated { get; } = new("code.updated");

    /// <summary><c>form.submitted</c></summary>
    public static HookEvent FormSubmitted { get; } = new("form.submitted");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator HookEvent(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<HookEvent>(text => new(text), value => value.Value);
}

/// <summary>A barcode symbology.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct BarcodeFormat(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>ean13</c></summary>
    public static BarcodeFormat Ean13 { get; } = new("ean13");

    /// <summary><c>ean8</c></summary>
    public static BarcodeFormat Ean8 { get; } = new("ean8");

    /// <summary><c>upca</c></summary>
    public static BarcodeFormat Upca { get; } = new("upca");

    /// <summary><c>upce</c></summary>
    public static BarcodeFormat Upce { get; } = new("upce");

    /// <summary><c>isbn</c></summary>
    public static BarcodeFormat Isbn { get; } = new("isbn");

    /// <summary><c>issn</c></summary>
    public static BarcodeFormat Issn { get; } = new("issn");

    /// <summary><c>ismn</c></summary>
    public static BarcodeFormat Ismn { get; } = new("ismn");

    /// <summary><c>code128</c></summary>
    public static BarcodeFormat Code128 { get; } = new("code128");

    /// <summary><c>code39</c></summary>
    public static BarcodeFormat Code39 { get; } = new("code39");

    /// <summary><c>code93</c></summary>
    public static BarcodeFormat Code93 { get; } = new("code93");

    /// <summary><c>codabar</c></summary>
    public static BarcodeFormat Codabar { get; } = new("codabar");

    /// <summary><c>itf14</c></summary>
    public static BarcodeFormat Itf14 { get; } = new("itf14");

    /// <summary><c>gs1-128</c></summary>
    public static BarcodeFormat Gs1128 { get; } = new("gs1-128");

    /// <summary><c>gs1-databar</c></summary>
    public static BarcodeFormat Gs1Databar { get; } = new("gs1-databar");

    /// <summary><c>gs1-databar-expanded</c></summary>
    public static BarcodeFormat Gs1DatabarExpanded { get; } = new("gs1-databar-expanded");

    /// <summary><c>intelligent-mail</c></summary>
    public static BarcodeFormat IntelligentMail { get; } = new("intelligent-mail");

    /// <summary><c>datamatrix</c></summary>
    public static BarcodeFormat Datamatrix { get; } = new("datamatrix");

    /// <summary><c>pdf417</c></summary>
    public static BarcodeFormat Pdf417 { get; } = new("pdf417");

    /// <summary><c>aztec</c></summary>
    public static BarcodeFormat Aztec { get; } = new("aztec");

    /// <summary><c>microqr</c></summary>
    public static BarcodeFormat Microqr { get; } = new("microqr");

    /// <summary><c>rmqr</c></summary>
    public static BarcodeFormat Rmqr { get; } = new("rmqr");

    /// <summary><c>maxicode</c></summary>
    public static BarcodeFormat Maxicode { get; } = new("maxicode");

    /// <summary><c>dotcode</c></summary>
    public static BarcodeFormat Dotcode { get; } = new("dotcode");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator BarcodeFormat(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<BarcodeFormat>(text => new(text), value => value.Value);
}

/// <summary>The image format of a barcode.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct BarcodeImageType(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>png</c></summary>
    public static BarcodeImageType Png { get; } = new("png");

    /// <summary><c>jpg</c></summary>
    public static BarcodeImageType Jpg { get; } = new("jpg");

    /// <summary><c>webp</c></summary>
    public static BarcodeImageType Webp { get; } = new("webp");

    /// <summary><c>avif</c></summary>
    public static BarcodeImageType Avif { get; } = new("avif");

    /// <summary><c>bmp</c></summary>
    public static BarcodeImageType Bmp { get; } = new("bmp");

    /// <summary><c>svg</c></summary>
    public static BarcodeImageType Svg { get; } = new("svg");

    /// <summary><c>pdf</c></summary>
    public static BarcodeImageType Pdf { get; } = new("pdf");

    /// <summary><c>eps</c></summary>
    public static BarcodeImageType Eps { get; } = new("eps");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator BarcodeImageType(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<BarcodeImageType>(text => new(text), value => value.Value);
}

/// <summary>Which saved barcodes <see cref="BarcodesService.ListAsync"/> lists.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct BarcodeListStatus(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>active</c></summary>
    public static BarcodeListStatus Active { get; } = new("active");

    /// <summary><c>trash</c></summary>
    public static BarcodeListStatus Trash { get; } = new("trash");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator BarcodeListStatus(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<BarcodeListStatus>(text => new(text), value => value.Value);
}

/// <summary>The kind of a community item.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct CommunityItemType(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>frame</c></summary>
    public static CommunityItemType Frame { get; } = new("frame");

    /// <summary><c>theme</c></summary>
    public static CommunityItemType Theme { get; } = new("theme");

    /// <summary><c>collection</c></summary>
    public static CommunityItemType Collection { get; } = new("collection");

    /// <summary><c>page-template</c></summary>
    public static CommunityItemType PageTemplate { get; } = new("page-template");

    /// <summary><c>kit</c></summary>
    public static CommunityItemType Kit { get; } = new("kit");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator CommunityItemType(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<CommunityItemType>(text => new(text), value => value.Value);
}

/// <summary>How AI art uses the code: the code itself as the picture, a scene around it, or a photo.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ArtMode(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>code</c></summary>
    public static ArtMode Code { get; } = new("code");

    /// <summary><c>scene</c></summary>
    public static ArtMode Scene { get; } = new("scene");

    /// <summary><c>photo</c></summary>
    public static ArtMode Photo { get; } = new("photo");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ArtMode(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ArtMode>(text => new(text), value => value.Value);
}

/// <summary>A preset art style for <see cref="ArtRequest.Style"/>.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ArtStyle(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>watercolor</c></summary>
    public static ArtStyle Watercolor { get; } = new("watercolor");

    /// <summary><c>oil-painting</c></summary>
    public static ArtStyle OilPainting { get; } = new("oil-painting");

    /// <summary><c>anime</c></summary>
    public static ArtStyle Anime { get; } = new("anime");

    /// <summary><c>cartoon</c></summary>
    public static ArtStyle Cartoon { get; } = new("cartoon");

    /// <summary><c>pixel-art</c></summary>
    public static ArtStyle PixelArt { get; } = new("pixel-art");

    /// <summary><c>pop-art</c></summary>
    public static ArtStyle PopArt { get; } = new("pop-art");

    /// <summary><c>charcoal</c></summary>
    public static ArtStyle Charcoal { get; } = new("charcoal");

    /// <summary><c>ink</c></summary>
    public static ArtStyle Ink { get; } = new("ink");

    /// <summary><c>cyberpunk</c></summary>
    public static ArtStyle Cyberpunk { get; } = new("cyberpunk");

    /// <summary><c>fantasy</c></summary>
    public static ArtStyle Fantasy { get; } = new("fantasy");

    /// <summary><c>photographic</c></summary>
    public static ArtStyle Photographic { get; } = new("photographic");

    /// <summary><c>low-poly</c></summary>
    public static ArtStyle LowPoly { get; } = new("low-poly");

    /// <summary><c>papercut</c></summary>
    public static ArtStyle Papercut { get; } = new("papercut");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ArtStyle(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ArtStyle>(text => new(text), value => value.Value);
}

/// <summary>How the finished art was blended with the code to keep it scannable.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct ArtBlend(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>none</c></summary>
    public static ArtBlend None { get; } = new("none");

    /// <summary><c>least</c></summary>
    public static ArtBlend Least { get; } = new("least");

    /// <summary><c>image-qr</c></summary>
    public static ArtBlend ImageQr { get; } = new("image-qr");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator ArtBlend(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<ArtBlend>(text => new(text), value => value.Value);
}

/// <summary>A QRdx plan.</summary>
/// <param name="Value">The API's text for the value.</param>
[JsonConverter(typeof(Converter))]
public readonly record struct Plan(string Value)
{
    /// <summary>The API's text for the value.</summary>
    public string Value { get; } = Value ?? throw new ArgumentNullException(nameof(Value));

    /// <summary><c>free</c></summary>
    public static Plan Free { get; } = new("free");

    /// <summary><c>pro</c></summary>
    public static Plan Pro { get; } = new("pro");

    /// <summary><c>business</c></summary>
    public static Plan Business { get; } = new("business");

    /// <summary>Wraps any value, including one this version doesn't list.</summary>
    public static implicit operator Plan(string value) => new(value);

    /// <inheritdoc/>
    public override string ToString() => Value;

    internal sealed class Converter() : StringValueJsonConverter<Plan>(text => new(text), value => value.Value);
}
