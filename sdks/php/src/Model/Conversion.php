<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A reported conversion. `$duplicate` is true when one with the same `id`
 * was already recorded.
 */
final readonly class Conversion
{
    public function __construct(
        public string $id,
        public string $codeId,
        /** The attributed scan, or null when reported by code id */
        public ?string $scanId,
        public bool $duplicate,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->string('id'), $f->string('codeId'), $f->nullableString('scanId'), $f->bool('duplicate'));
    }
}
