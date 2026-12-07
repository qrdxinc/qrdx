<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A REST hook: events posted to a URL.
 */
final readonly class Hook
{
    /**
     * @param list<string> $events such as "scan.created" and "code.updated"
     */
    public function __construct(
        public string $id,
        /** Where events are posted; only the origin unless the key manages hooks (codes:write) */
        public string $targetUrl,
        public array $events,
        /** The event, when the subscription has exactly one */
        public ?string $event,
        public bool $active,
        public \DateTimeImmutable $createdAt,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            $f->string('id'),
            $f->string('target_url'),
            $f->strings('events'),
            $f->nullableString('event'),
            $f->bool('active'),
            $f->dateTime('created_at'),
        );
    }
}
