<?php

declare(strict_types=1);

namespace Qrdx;

/**
 * One page of a list (`limit` and `offset`), and how many items the whole
 * list has (`total`). Iterate it or count it like an array.
 *
 * @template T
 *
 * @implements \IteratorAggregate<int, T>
 */
final readonly class Page implements \Countable, \IteratorAggregate
{
    /**
     * @param list<T> $data
     */
    public function __construct(
        public array $data,
        public int $total,
        public int $limit,
        public int $offset,
    ) {}

    /** Whether items come after this page. */
    public function hasMore(): bool
    {
        return $this->offset + \count($this->data) < $this->total;
    }

    /**
     * @return \ArrayIterator<int, T>
     */
    public function getIterator(): \ArrayIterator
    {
        return new \ArrayIterator($this->data);
    }

    public function count(): int
    {
        return \count($this->data);
    }
}
