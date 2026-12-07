<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A path on a code's custom domain, such as an old link, that opens the code.
 */
final readonly class PathAlias
{
    public function __construct(
        public string $id,
        public string $path,
        /** The full link, on the code's custom domain */
        public string $url,
        public \DateTimeImmutable $createdAt,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->string('id'), $f->string('path'), $f->string('url'), $f->dateTime('createdAt'));
    }
}
