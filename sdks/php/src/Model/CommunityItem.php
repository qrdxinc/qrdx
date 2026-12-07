<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A community frame, theme, collection, page template or kit, as lists show
 * it. Render a frame or theme with `$client->render($data, item: $item->id)`.
 */
final readonly class CommunityItem
{
    /**
     * @param list<string> $tags
     */
    public function __construct(
        /** Such as "frame:wifi-card" */
        public string $id,
        /** "frame", "theme", "collection", "page-template" or "kit" */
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
        /** Collections: how many items they hold */
        public ?int $itemCount,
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
        );
    }
}
