<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * How a saved barcode is drawn.
 */
final readonly class BarcodeOptions
{
    public function __construct(
        /** Bars and text, as hex */
        public string $foreground,
        public string $background,
        public bool $showText,
        public float $barHeightMm,
        /** Blank margin, in modules */
        public int $quietZone,
        /** Pixels per module in raster images */
        public int $scale,
        /** 0, 90, 180 or 270 degrees clockwise */
        public int $rotation,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            $f->string('foreground'),
            $f->string('background'),
            $f->bool('showText'),
            $f->float('barHeightMm'),
            $f->int('quietZone'),
            $f->int('scale'),
            $f->int('rotation'),
        );
    }
}
