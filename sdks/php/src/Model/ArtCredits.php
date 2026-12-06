<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The workspace's AI art allowance.
 */
final readonly class ArtCredits
{
    public function __construct(
        /** "free", "pro" or "business" */
        public string $plan,
        /** Images a month (null: no limit) */
        public ?int $limit,
        public int $used,
        public ?int $remaining,
        /** Whether the allowance is shared by the workspace */
        public bool $pooled,
        public string $resetsAt,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            $f->string('plan'),
            $f->nullableInt('limit'),
            $f->int('used'),
            $f->nullableInt('remaining'),
            $f->bool('pooled'),
            $f->string('resetsAt'),
        );
    }
}
