<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A webhook delivery's body. `$data` is the event's payload, with snake_case
 * keys (https://qrdx.dev/docs/webhooks lists each type's fields).
 */
final readonly class WebhookEvent
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(
        public string $id,
        /** "scan.created", "scan.milestone", "code.created", "code.updated" or "form.submitted" */
        public string $type,
        public \DateTimeImmutable $createdAt,
        public array $data,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->string('id'), $f->string('type'), $f->dateTime('created_at'), $f->object('data'));
    }
}
