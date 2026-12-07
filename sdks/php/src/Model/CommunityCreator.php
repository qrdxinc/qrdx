<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * Who published a community item.
 */
final readonly class CommunityCreator
{
    public function __construct(
        /** The creator's @handle */
        public ?string $handle,
        public string $name,
        /** QRdx's own profile (@qrdx) */
        public bool $official,
        public bool $verified,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->nullableString('handle'), $f->string('name'), $f->bool('official'), $f->bool('verified'));
    }
}
