<?php

declare(strict_types=1);

namespace Qrdx\Internal;

use Qrdx\Exception\DecodeException;

/**
 * Reads a decoded JSON object field by field, checking each type, so a
 * response that doesn't match the API's schema fails with a DecodeException
 * that names the field instead of a TypeError later.
 *
 * A nullable field may also be missing (it reads as null), which covers the
 * optional fields and `Prefer: return=minimal`.
 *
 * @internal
 */
final readonly class Fields
{
    /**
     * @param array<mixed> $data
     */
    private function __construct(private array $data, private string $path) {}

    public static function of(mixed $value, string $path): self
    {
        if (!\is_array($value) || ($value !== [] && array_is_list($value))) {
            throw new DecodeException("$path should be a JSON object, got " . get_debug_type($value) . '.');
        }

        return new self($value, $path);
    }

    /**
     * A JSON list of objects.
     *
     * @return list<self>
     */
    public static function listOf(mixed $value, string $path): array
    {
        if (!\is_array($value) || !array_is_list($value)) {
            throw new DecodeException("$path should be a JSON list, got " . get_debug_type($value) . '.');
        }
        $items = [];
        foreach ($value as $index => $item) {
            $items[] = self::of($item, "{$path}[$index]");
        }

        return $items;
    }

    public function has(string $key): bool
    {
        return \array_key_exists($key, $this->data);
    }

    public function string(string $key): string
    {
        $value = $this->data[$key] ?? null;

        return \is_string($value) ? $value : throw $this->wrong($key, 'a string');
    }

    public function nullableString(string $key): ?string
    {
        $value = $this->data[$key] ?? null;

        return $value === null || \is_string($value) ? $value : throw $this->wrong($key, 'a string or null');
    }

    public function int(string $key): int
    {
        return self::toInt($this->data[$key] ?? null) ?? throw $this->wrong($key, 'an integer');
    }

    public function nullableInt(string $key): ?int
    {
        $value = $this->data[$key] ?? null;

        return $value === null ? null : (self::toInt($value) ?? throw $this->wrong($key, 'an integer or null'));
    }

    public function float(string $key): float
    {
        $value = $this->data[$key] ?? null;

        return \is_int($value) || \is_float($value) ? (float) $value : throw $this->wrong($key, 'a number');
    }

    public function nullableFloat(string $key): ?float
    {
        $value = $this->data[$key] ?? null;

        return match (true) {
            $value === null => null,
            \is_int($value), \is_float($value) => (float) $value,
            default => throw $this->wrong($key, 'a number or null'),
        };
    }

    public function bool(string $key): bool
    {
        $value = $this->data[$key] ?? null;

        return \is_bool($value) ? $value : throw $this->wrong($key, 'a boolean');
    }

    public function dateTime(string $key): \DateTimeImmutable
    {
        return $this->nullableDateTime($key) ?? throw $this->wrong($key, 'a date-time');
    }

    public function nullableDateTime(string $key): ?\DateTimeImmutable
    {
        $value = $this->nullableString($key);
        if ($value === null) {
            return null;
        }
        // ISO 8601 as the API writes it: 2026-11-02T10:00:00.000Z
        if (preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/', $value) !== 1) {
            throw $this->wrong($key, 'an ISO 8601 date-time');
        }
        try {
            return new \DateTimeImmutable($value);
        } catch (\Exception) {
            throw $this->wrong($key, 'an ISO 8601 date-time');
        }
    }

    /**
     * A JSON object kept as an array, such as a code's style.
     *
     * @return array<string, mixed>
     */
    public function object(string $key): array
    {
        return $this->nullableObject($key) ?? throw $this->wrong($key, 'an object');
    }

    /**
     * @return array<string, mixed>|null
     */
    public function nullableObject(string $key): ?array
    {
        $value = $this->data[$key] ?? null;
        if ($value === null) {
            return null;
        }
        if (!\is_array($value) || ($value !== [] && array_is_list($value))) {
            throw $this->wrong($key, 'an object');
        }
        $object = [];
        foreach ($value as $name => $item) {
            $object[(string) $name] = $item;
        }

        return $object;
    }

    /**
     * @return list<string>
     */
    public function strings(string $key): array
    {
        $value = $this->data[$key] ?? null;
        if (!\is_array($value) || !array_is_list($value)) {
            throw $this->wrong($key, 'a list of strings');
        }
        foreach ($value as $item) {
            if (!\is_string($item)) {
                throw $this->wrong($key, 'a list of strings');
            }
        }

        /** @var list<string> $value */
        return $value;
    }

    /** A nested object. */
    public function fields(string $key): self
    {
        return self::of($this->data[$key] ?? null, "$this->path.$key");
    }

    public function nullableFields(string $key): ?self
    {
        $value = $this->data[$key] ?? null;

        return $value === null ? null : self::of($value, "$this->path.$key");
    }

    /**
     * A list of nested objects.
     *
     * @return list<self>
     */
    public function list(string $key): array
    {
        return self::listOf($this->data[$key] ?? null, "$this->path.$key");
    }

    private static function toInt(mixed $value): ?int
    {
        if (\is_int($value)) {
            return $value;
        }
        // JSON has one number type: 90.0 is the integer 90
        if (\is_float($value) && floor($value) === $value && abs($value) <= 2 ** 53) {
            return (int) $value;
        }

        return null;
    }

    private function wrong(string $key, string $expected): DecodeException
    {
        $what = \array_key_exists($key, $this->data) ? get_debug_type($this->data[$key]) : 'nothing';

        return new DecodeException("$this->path.$key should be $expected, got $what.");
    }
}
