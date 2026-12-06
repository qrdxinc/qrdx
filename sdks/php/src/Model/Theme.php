<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A saved theme: a design to reuse.
 */
final readonly class Theme
{
    /**
     * @param array<string, mixed> $style the design, in the API's JSON shape
     */
    public function __construct(
        public string $id,
        public string $name,
        public array $style,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $updatedAt,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            $f->string('id'),
            $f->string('name'),
            $f->object('style'),
            $f->dateTime('createdAt'),
            $f->dateTime('updatedAt'),
        );
    }
}
