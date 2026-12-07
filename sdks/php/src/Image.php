<?php

declare(strict_types=1);

namespace Qrdx;

/**
 * An image from the API: its bytes and their content type, such as
 * "image/svg+xml" or "image/png". For SVG and EPS, `$bytes` is the markup.
 */
final readonly class Image
{
    public function __construct(
        public string $bytes,
        public string $contentType,
    ) {}

    /**
     * Writes the image to a file.
     *
     * @throws \RuntimeException when the file can't be written
     */
    public function save(string $path): void
    {
        if (@file_put_contents($path, $this->bytes) !== \strlen($this->bytes)) {
            $reason = error_get_last()['message'] ?? 'unknown error';

            throw new \RuntimeException("Couldn't write the image to $path: $reason");
        }
    }
}
