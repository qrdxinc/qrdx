package dev.qrdx

import java.util.Spliterator
import java.util.Spliterators
import java.util.stream.Stream
import java.util.stream.StreamSupport

/**
 * One page of a list: [data], and the list's [total] matching the filters.
 * A page iterates its own items.
 */
public class Page<T>(
    public val data: List<T>,
    public val total: Int,
    public val limit: Int,
    public val offset: Int,
) : Iterable<T> {
    /** Whether items come after this page. */
    public fun hasMore(): Boolean = offset + data.size < total

    override fun iterator(): Iterator<T> = data.iterator()

    override fun equals(other: Any?): Boolean =
        other is Page<*> && other.data == data && other.total == total && other.limit == limit && other.offset == offset

    override fun hashCode(): Int = listOf(data, total, limit, offset).hashCode()

    override fun toString(): String = "Page(offset=$offset, limit=$limit, total=$total, data=$data)"
}

/**
 * Every item of a list, fetched a page at a time as you go. Nothing is
 * fetched until you iterate, and each iteration starts again from the first
 * page. An API error while fetching a page is thrown from the iteration.
 *
 * Java: a `for` loop, or [stream] (Android API 24). Kotlin: a `for` loop, or
 * [asSequence] for `filter`, `take` and the rest, lazily.
 */
public class Pager<T> internal constructor(
    private val pages: () -> Iterator<List<T>>,
) : Iterable<T> {
    override fun iterator(): Iterator<T> =
        iterator {
            val source = pages()
            while (source.hasNext()) yieldAll(source.next())
        }

    public fun asSequence(): Sequence<T> = Sequence { iterator() }

    public fun stream(): Stream<T> =
        StreamSupport.stream(Spliterators.spliteratorUnknownSize(iterator(), Spliterator.ORDERED), false)

    internal companion object {
        /** Pages by `limit` and `offset`, until a page is empty or the last. */
        fun <T> offsets(
            start: Int,
            fetch: (offset: Int) -> Page<T>,
        ): Pager<T> =
            Pager {
                iterator {
                    var offset = start
                    while (true) {
                        val page = fetch(offset)
                        yield(page.data)
                        if (page.data.isEmpty() || !page.hasMore()) break
                        offset += page.data.size
                    }
                }
            }
    }
}
