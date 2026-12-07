<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * What a delete did. A saved barcode is moved to the trash: `$deleted` is
 * false and `$trashed` true.
 */
final readonly class Deleted
{
    public function __construct(
        public string $id,
        public bool $deleted,
        public bool $trashed = false,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->string('id'), $f->bool('deleted'), $f->has('trashed') && $f->bool('trashed'));
    }
}
