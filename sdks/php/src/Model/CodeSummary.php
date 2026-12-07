<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A created code as `Codes::createManyMinimal()` returns it (`Prefer:
 * return=minimal`): these fields only, none of a Code's design, scans or
 * other fields. `Codes::get()` returns the code in full.
 */
final readonly class CodeSummary
{
    public function __construct(
        public string $id,
        public string $slug,
        public string $shortLink,
        public ?string $defaultShortLink,
        public string $nfcLink,
        public string $destinationUrl,
        public ?string $title,
        /** "active", "archived" or "disabled" */
        public string $status,
        public \DateTimeImmutable $createdAt,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            id: $f->string('id'),
            slug: $f->string('slug'),
            shortLink: $f->string('shortLink'),
            defaultShortLink: $f->nullableString('defaultShortLink'),
            nfcLink: $f->string('nfcLink'),
            destinationUrl: $f->string('destinationUrl'),
            title: $f->nullableString('title'),
            status: $f->string('status'),
            createdAt: $f->dateTime('createdAt'),
        );
    }
}
