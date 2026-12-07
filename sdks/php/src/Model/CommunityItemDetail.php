<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * One community item with its design. Item text is written by community
 * members.
 */
final readonly class CommunityItemDetail
{
    /**
     * @param list<string> $tags
     * @param array<string, mixed>|null $style the design, in the API's JSON shape
     * @param list<string> $contentTypes content types a frame suits (empty: any)
     * @param list<string> $items collections and kits: their items' ids, in order
     */
    public function __construct(
        public string $id,
        public string $type,
        public string $name,
        public ?string $description,
        public CommunityCreator $creator,
        public bool $official,
        public array $tags,
        public int $likes,
        public int $uses,
        public int $version,
        public string $license,
        public string $url,
        public ?string $publishedAt,
        public ?int $itemCount,
        public ?array $style,
        public array $contentTypes,
        public ?int $scanScore,
        public array $items,
        /** Page templates: the hosted page type, such as "links" or "menu" */
        public ?string $pageType,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            id: $f->string('id'),
            type: $f->string('type'),
            name: $f->string('name'),
            description: $f->nullableString('description'),
            creator: CommunityCreator::from($f->fields('creator')),
            official: $f->bool('official'),
            tags: $f->strings('tags'),
            likes: $f->int('likes'),
            uses: $f->int('uses'),
            version: $f->int('version'),
            license: $f->string('license'),
            url: $f->string('url'),
            publishedAt: $f->nullableString('publishedAt'),
            itemCount: $f->nullableInt('itemCount'),
            style: $f->nullableObject('style'),
            contentTypes: $f->strings('contentTypes'),
            scanScore: $f->nullableInt('scanScore'),
            items: $f->has('items') ? $f->strings('items') : [],
            pageType: $f->nullableString('pageType'),
        );
    }
}
