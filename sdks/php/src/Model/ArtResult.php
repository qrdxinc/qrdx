<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The artwork and the allowance left after it.
 */
final readonly class ArtResult
{
    public function __construct(
        public ArtImage $image,
        public ?ArtCredits $credits,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $credits = $f->nullableFields('credits');

        return new self(ArtImage::from($f->fields('data')), $credits === null ? null : ArtCredits::from($credits));
    }
}
