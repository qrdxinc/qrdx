/** biome-ignore-all lint/style/noMagicNumbers: PNG format constants */
/** biome-ignore-all lint/suspicious/noBitwiseOperators: CRC-32 */
// An 8-bit RGBA PNG writer with no DOM. Lottie image assets and Node tests
// need PNG bytes; canvas.toDataURL is missing on some stand-in canvases.

import { deflate } from "./png";

const SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const PNG_MAX_DIMENSION = 16_384;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index++) {
    let crc = index;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? 0xed_b8_83_20 ^ (crc >>> 1) : crc >>> 1;
    }
    table[index] = crc >>> 0;
  }
  return table;
})();

const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xff_ff_ff_ff;
  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & 255] as number) ^ (crc >>> 8);
  }
  return (crc ^ 0xff_ff_ff_ff) >>> 0;
};

const chunk = (type: string, data: Uint8Array): Uint8Array => {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let index = 0; index < 4; index++) {
    out[4 + index] = type.charCodeAt(index);
  }
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
};

/**
 * RGBA pixels as an 8-bit PNG. Throws a RangeError for a bad size, and an
 * Error when Compression Streams are unavailable.
 */
export async function encodePNG(
  rgba: ArrayLike<number>,
  width: number,
  height: number
): Promise<Uint8Array> {
  if (
    !(Number.isInteger(width) && Number.isInteger(height)) ||
    width < 1 ||
    height < 1 ||
    width > PNG_MAX_DIMENSION ||
    height > PNG_MAX_DIMENSION
  ) {
    throw new RangeError(
      `PNG width and height must be whole numbers from 1 to ${PNG_MAX_DIMENSION}`
    );
  }
  if (rgba.length !== width * height * 4) {
    throw new RangeError(
      `Expected ${width * height * 4} RGBA bytes for ${width} x ${height}`
    );
  }
  const rows = new Uint8Array((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const at = y * (width * 4 + 1);
    rows[at] = 0;
    for (let x = 0; x < width * 4; x++) {
      rows[at + 1 + x] = rgba[y * width * 4 + x] as number;
    }
  }
  const compressed = await deflate(rows);
  if (!compressed) {
    throw new Error("PNG encoding needs Compression Streams");
  }
  const ihdr = new Uint8Array(13);
  const header = new DataView(ihdr.buffer);
  header.setUint32(0, width);
  header.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const parts = [
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", new Uint8Array(0)),
  ];
  let total = 0;
  for (const part of parts) {
    total += part.length;
  }
  const file = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    file.set(part, offset);
    offset += part.length;
  }
  return file;
}
