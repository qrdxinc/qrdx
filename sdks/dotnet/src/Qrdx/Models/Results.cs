using System.Text;

namespace Qrdx;

/// <summary>One page of a list, and the list's total.</summary>
/// <typeparam name="T">The item type.</typeparam>
public sealed record Page<T>
{
    /// <summary>The page's items.</summary>
    public required IReadOnlyList<T> Data { get; init; }

    /// <summary>Items in the whole list.</summary>
    public required int Total { get; init; }

    /// <summary>The page size asked for.</summary>
    public required int Limit { get; init; }

    /// <summary>Items skipped before this page.</summary>
    public required int Offset { get; init; }

    /// <summary>Community lists: a reminder that the items' text is written by community members.</summary>
    public string? Notice { get; init; }

    /// <summary>Whether items follow this page.</summary>
    public bool HasMore => Offset + Data.Count < Total;
}

/// <summary>An image from the API: its bytes and their content type.</summary>
/// <param name="Bytes">The image.</param>
/// <param name="ContentType">Its media type, such as <c>image/svg+xml</c> or <c>image/png</c>.</param>
public sealed record QrdxImage(byte[] Bytes, string ContentType)
{
    /// <summary>The image as text, for SVG and EPS.</summary>
    public string Text => Encoding.UTF8.GetString(Bytes);

    /// <summary>Writes the image to a file.</summary>
    /// <param name="path">The file to write.</param>
    /// <param name="cancellationToken">Stops the write.</param>
    /// <returns>A task that ends when the file is written.</returns>
    public async Task SaveAsync(string path, CancellationToken cancellationToken = default)
    {
#if NET
        await File.WriteAllBytesAsync(path, Bytes, cancellationToken).ConfigureAwait(false);
#else
        using var file = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None, 4096, useAsync: true);
        await file.WriteAsync(Bytes, 0, Bytes.Length, cancellationToken).ConfigureAwait(false);
#endif
    }
}
