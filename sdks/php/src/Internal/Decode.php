<?php

declare(strict_types=1);

namespace Qrdx\Internal;

use Qrdx\Page;

/**
 * Reads list responses into models.
 *
 * @internal
 */
final class Decode
{
    /**
     * A `{ data, pagination }` response.
     *
     * @template T
     *
     * @param \Closure(Fields): T $item
     *
     * @return Page<T>
     */
    public static function page(mixed $body, string $path, \Closure $item): Page
    {
        $f = Fields::of($body, $path);
        $pagination = $f->fields('pagination');

        return new Page(
            array_map($item, $f->list('data')),
            $pagination->int('total'),
            $pagination->int('limit'),
            $pagination->int('offset'),
        );
    }

    /**
     * A JSON list of models.
     *
     * @template T
     *
     * @param \Closure(Fields): T $item
     *
     * @return list<T>
     */
    public static function list(mixed $value, string $path, \Closure $item): array
    {
        return array_map($item, Fields::listOf($value, $path));
    }
}
