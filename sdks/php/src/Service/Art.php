<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Exception\InvalidArgumentException;
use Qrdx\Image;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\ArtResult;

/**
 * AI QR art: `$client->art`. Each image uses one credit of the workspace's
 * monthly allowance; a failed call uses none, so server errors are retried.
 *
 * Art takes up to a minute and a half: give your HTTP client a timeout of
 * at least 90 seconds.
 */
final readonly class Art
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * Paints a QR code into AI artwork (POST /art). Send `$text` (what the
     * code encodes) or `$code` (a dynamic code's id). The result's
     * `image->imageUrl` is a PNG data: URL.
     *
     * @param string|null $mode "code" (the default), "scene" or "photo"
     * @param string|null $style a quick look, such as "watercolor" or "pixel-art"
     * @param string|null $reference a PNG or JPEG data: URL for colours and shapes
     * @param string|null $photo photo mode: your picture as a PNG or JPEG data: URL
     */
    public function create(
        ?string $text = null,
        ?string $code = null,
        ?string $prompt = null,
        ?string $negativePrompt = null,
        ?int $visibility = null,
        ?int $creativity = null,
        ?int $seed = null,
        ?string $reference = null,
        ?string $mode = null,
        ?string $style = null,
        ?string $photo = null,
    ): ArtResult {
        $body = self::body($text, $code, $prompt, $negativePrompt, $visibility, $creativity, $seed, $reference, $mode, $style, $photo);

        return ArtResult::from(Fields::of($this->transport->json(new Request('POST', '/art', json: $body, retrySafe: true)), 'POST /art'));
    }

    /**
     * The same artwork as create(), as PNG bytes (POST /art?format=png).
     */
    public function createPng(
        ?string $text = null,
        ?string $code = null,
        ?string $prompt = null,
        ?string $negativePrompt = null,
        ?int $visibility = null,
        ?int $creativity = null,
        ?int $seed = null,
        ?string $reference = null,
        ?string $mode = null,
        ?string $style = null,
        ?string $photo = null,
    ): Image {
        $body = self::body($text, $code, $prompt, $negativePrompt, $visibility, $creativity, $seed, $reference, $mode, $style, $photo);

        return $this->transport->image(new Request('POST', '/art', ['format' => 'png'], $body, retrySafe: true));
    }

    /**
     * @return array<string, string|int>
     */
    private static function body(
        ?string $text,
        ?string $code,
        ?string $prompt,
        ?string $negativePrompt,
        ?int $visibility,
        ?int $creativity,
        ?int $seed,
        ?string $reference,
        ?string $mode,
        ?string $style,
        ?string $photo,
    ): array {
        if ($text === null && $code === null) {
            throw new InvalidArgumentException('Art needs text: or code:.');
        }

        return array_filter(
            [
                'text' => $text,
                'code' => $code,
                'prompt' => $prompt,
                'negativePrompt' => $negativePrompt,
                'visibility' => $visibility,
                'creativity' => $creativity,
                'seed' => $seed,
                'reference' => $reference,
                'mode' => $mode,
                'style' => $style,
                'photo' => $photo,
            ],
            static fn(string|int|null $value): bool => $value !== null,
        );
    }
}
