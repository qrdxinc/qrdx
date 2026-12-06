<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A hook just created. `$secret` signs its deliveries (check them with
 * Qrdx\Webhook::verify) and is shown only in this response: store it.
 */
final readonly class CreatedHook
{
    /**
     * @param list<string> $events
     */
    public function __construct(
        public string $id,
        public string $targetUrl,
        public array $events,
        public ?string $event,
        public bool $active,
        public \DateTimeImmutable $createdAt,
        public string $secret,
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
            $f->string('secret'),
        );
    }
}
