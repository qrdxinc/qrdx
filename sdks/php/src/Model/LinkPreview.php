<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The card chat and social apps show when a code's short link is shared,
 * served to their link-preview bots only: people still go straight to the
 * destination. A null field is left off the card. Pass one to
 * `$client->codes->create(linkPreview: …)` or `update(linkPreview: …)`.
 */
final readonly class LinkPreview
{
    public function __construct(
        /** Up to 70 characters */
        public ?string $title = null,
        /** Up to 200 characters */
        public ?string $description = null,
        /** A full https:// link to a public image; 1200×630 JPEG or PNG works best */
        public ?string $image = null,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->nullableString('title'), $f->nullableString('description'), $f->nullableString('image'));
    }

    /**
     * The JSON the API takes.
     *
     * @return array{title: string|null, description: string|null, image: string|null}
     */
    public function toArray(): array
    {
        return ['title' => $this->title, 'description' => $this->description, 'image' => $this->image];
    }
}
