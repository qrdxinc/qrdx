<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * AI QR art. `$imageUrl` is a PNG data: URL.
 */
final readonly class ArtImage
{
    /**
     * @param array{id: string, shortLink: string}|null $code the dynamic code the art encodes, when made with `code:`
     */
    public function __construct(
        public string $imageUrl,
        public int $width,
        public int $height,
        /** Send it again for a similar image */
        public int $seed,
        /** "code", "scene" or "photo" */
        public string $mode,
        public string $blend,
        public float $blendStrength,
        /** What the code encodes */
        public string $text,
        public ?array $code,
        public int $visibility,
        public int $creativity,
        /** The prompt QRdx wrote, when none was sent */
        public ?string $writtenPrompt,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $code = $f->nullableFields('code');

        return new self(
            imageUrl: $f->string('imageUrl'),
            width: $f->int('width'),
            height: $f->int('height'),
            seed: $f->int('seed'),
            mode: $f->string('mode'),
            blend: $f->string('blend'),
            blendStrength: $f->float('blendStrength'),
            text: $f->string('text'),
            code: $code === null ? null : ['id' => $code->string('id'), 'shortLink' => $code->string('shortLink')],
            visibility: $f->int('visibility'),
            creativity: $f->int('creativity'),
            writtenPrompt: $f->nullableString('writtenPrompt'),
        );
    }
}
