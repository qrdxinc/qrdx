<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The user an API key or OAuth token acts for.
 */
final readonly class Profile
{
    public function __construct(
        public string $id,
        public string $name,
        public string $email,
        public ?string $image,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->string('id'), $f->string('name'), $f->string('email'), $f->nullableString('image'));
    }
}
