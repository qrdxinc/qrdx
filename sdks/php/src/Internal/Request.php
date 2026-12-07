<?php

declare(strict_types=1);

namespace Qrdx\Internal;

use Qrdx\Exception\InvalidArgumentException;

/**
 * One API call: what to send.
 *
 * @internal
 */
final readonly class Request
{
    /** @var array<string, string|int|float> */
    public array $query;

    /** @var array<string, string> */
    public array $headers;

    /** Whether a 5xx or a dropped connection may be retried (a 429 always may) */
    public bool $retrySafe;

    /**
     * GET, PATCH and DELETE are safe to retry unless $retrySafe says otherwise.
     * Query values and headers that are null aren't sent.
     *
     * @param array<string, string|int|float|bool|null> $query
     * @param array<mixed>|null $json the JSON body, null for none
     * @param array<string, string|null> $headers
     */
    public function __construct(
        public string $method,
        public string $path,
        array $query = [],
        public ?array $json = null,
        array $headers = [],
        public Auth $auth = Auth::Required,
        ?bool $retrySafe = null,
    ) {
        $values = [];
        foreach ($query as $name => $value) {
            if ($value !== null) {
                $values[$name] = \is_bool($value) ? ($value ? 'true' : 'false') : $value;
            }
        }
        $this->query = $values;
        $this->headers = array_filter($headers, static fn(?string $value): bool => $value !== null);
        $this->retrySafe = $retrySafe ?? \in_array($method, ['GET', 'PATCH', 'DELETE'], true);
    }

    /**
     * A JSON object field: PHP writes an empty array as [], the API wants {}.
     *
     * @param array<mixed> $value
     *
     * @return array<mixed>|\stdClass
     */
    public static function object(array $value): array|\stdClass
    {
        return $value === [] ? new \stdClass() : $value;
    }

    /** A random UUID (version 4), for Idempotency-Key. */
    public static function uuid(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = \chr(\ord($bytes[6]) & 0x0F | 0x40);
        $bytes[8] = \chr(\ord($bytes[8]) & 0x3F | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }

    /** A path segment from an id, encoded; an empty id is refused. */
    public static function id(string $id): string
    {
        if ($id === '') {
            throw new InvalidArgumentException("An id can't be empty.");
        }

        return rawurlencode($id);
    }
}
