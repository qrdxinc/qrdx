<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A dynamic code. `$shortLink` is what the QR code encodes: change
 * `$destinationUrl` later and the printed code keeps working.
 */
final readonly class Code
{
    /**
     * @param array<string, mixed>|null $style the design, in the API's JSON shape (null when the code has none)
     */
    public function __construct(
        public string $id,
        public string $slug,
        public string $shortLink,
        public ?string $defaultShortLink,
        public string $nfcLink,
        public ?CodeDomain $domain,
        public string $destinationUrl,
        public ?string $title,
        public string $contentType,
        /** "redirect" or "page" (a hosted page) */
        public string $kind,
        public ?string $pageId,
        /** "active", "archived" or "disabled" */
        public string $status,
        public ?array $style,
        public int $scanCount,
        public ?\DateTimeImmutable $lastScannedAt,
        public ?\DateTimeImmutable $archivedAt,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $updatedAt,
        public ?string $organizationId,
        public bool $preciseLocation,
        /** The card chat and social apps show when the short link is shared; null when the code has none */
        public ?LinkPreview $linkPreview,
        public bool $frozen,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $domain = $f->nullableFields('domain');
        $linkPreview = $f->nullableFields('linkPreview');

        return new self(
            id: $f->string('id'),
            slug: $f->string('slug'),
            shortLink: $f->string('shortLink'),
            defaultShortLink: $f->nullableString('defaultShortLink'),
            nfcLink: $f->string('nfcLink'),
            domain: $domain === null ? null : CodeDomain::from($domain),
            destinationUrl: $f->string('destinationUrl'),
            title: $f->nullableString('title'),
            contentType: $f->string('contentType'),
            kind: $f->string('kind'),
            pageId: $f->nullableString('pageId'),
            status: $f->string('status'),
            style: $f->nullableObject('style'),
            scanCount: $f->int('scanCount'),
            lastScannedAt: $f->nullableDateTime('lastScannedAt'),
            archivedAt: $f->nullableDateTime('archivedAt'),
            createdAt: $f->dateTime('createdAt'),
            updatedAt: $f->dateTime('updatedAt'),
            organizationId: $f->nullableString('organizationId'),
            preciseLocation: $f->bool('preciseLocation'),
            linkPreview: $linkPreview === null ? null : LinkPreview::from($linkPreview),
            frozen: $f->bool('frozen'),
        );
    }
}
