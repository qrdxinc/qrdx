<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The custom domain a code's short link uses.
 */
final readonly class CodeDomain
{
    public function __construct(
        public string $id,
        public string $hostname,
        public bool $verified,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->string('id'), $f->string('hostname'), $f->bool('verified'));
    }
}
