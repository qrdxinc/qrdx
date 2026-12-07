using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Serialization.Metadata;

namespace Qrdx.Http;

internal static class Paths
{
    /// <summary>An id as one escaped path segment; an empty id is a mistake, caught before sending.</summary>
    public static string Segment(string id, [CallerArgumentExpression(nameof(id))] string? name = null)
    {
        if (id is null)
        {
            throw new ArgumentNullException(name);
        }

        if (id.Length == 0)
        {
            throw new ArgumentException("The id can't be empty.", name);
        }

        return Uri.EscapeDataString(id);
    }

    public static byte[] Json<T>(T value, JsonTypeInfo<T> type) => JsonSerializer.SerializeToUtf8Bytes(value, type);
}

internal static class Check
{
    public static void NotNull(object? value, [CallerArgumentExpression(nameof(value))] string? name = null)
    {
        if (value is null)
        {
            throw new ArgumentNullException(name);
        }
    }
}

internal static class Paging
{
    /// <summary>Every item of a list, a page at a time, from <paramref name="offset"/> on; nothing is fetched until the first item is asked for.</summary>
    public static async IAsyncEnumerable<T> AllAsync<T>(
        int offset,
        Func<int, CancellationToken, Task<Page<T>>> page,
        [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        while (true)
        {
            var current = await page(offset, cancellationToken).ConfigureAwait(false);
            foreach (var item in current.Data)
            {
                yield return item;
            }

            if (current.Data.Count == 0 || !current.HasMore)
            {
                yield break;
            }

            offset = current.Offset + current.Data.Count;
        }
    }
}
