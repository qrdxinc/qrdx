package dev.qrdx

import java.io.ByteArrayInputStream
import java.io.File
import java.io.InputStream
import java.io.OutputStream

/**
 * An image from the API: its bytes and their [contentType] (`image/svg+xml`,
 * `image/png`, `application/pdf`…). Immutable: [bytes] returns a copy, and
 * [writeTo], [inputStream] and [save] read the image without one.
 */
public class Image(
    bytes: ByteArray,
    public val contentType: String,
) {
    private val data: ByteArray = bytes.copyOf()

    /** A copy of the image's bytes. */
    public val bytes: ByteArray get() = data.copyOf()

    /** The size in bytes. */
    public val size: Int get() = data.size

    /** The image as text, for SVG markup and EPS. */
    public fun text(): String = String(data, Charsets.UTF_8)

    public fun inputStream(): InputStream = ByteArrayInputStream(data)

    public fun writeTo(output: OutputStream) {
        output.write(data)
    }

    public fun save(file: File) {
        file.writeBytes(data)
    }

    override fun equals(other: Any?): Boolean =
        other is Image && other.contentType == contentType && other.data.contentEquals(data)

    override fun hashCode(): Int = 31 * contentType.hashCode() + data.contentHashCode()

    override fun toString(): String = "Image($contentType, ${data.size} bytes)"
}
