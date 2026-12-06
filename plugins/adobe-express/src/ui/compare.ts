// The panel's own check of a vector copy before it's inserted: both SVGs
// drawn on canvases at the same size and compared pixel by pixel. The
// flattener is tested against every pattern qrdx draws (test/vector.test.ts),
// and this catches what the tests can't: a design nobody tried.
//
// Both are drawn SUPERSAMPLE times larger and averaged back down before they
// are compared. Chrome anti-aliases a <circle> and the same circle written as
// path data a little differently: at 320 px, every dot of a Classic code
// differed along its edge by more than the tolerance, so a correct copy of
// "WIFI:T:nopass;S:Corner Cafe Guest;;" differed in 1.83% of pixels and went
// in as a PNG (6 Dec 2026). Averaged down from four times the size, edge
// noise shrinks to a fraction of a pixel while a wrongly drawn shape still
// differs across its whole area.

/** How far apart (0–255, any channel) two pixels may be and still match. */
const CHANNEL_TOLERANCE = 64;
/**
 * The share of pixels allowed to differ (anti-aliasing along edges). It's
 * loose: at 320 pixels across, 0.5% is 512 pixels, room for a few whole
 * modules (about 7 on a version 4 code, 16 on a version 9). So this catches a
 * flattener that draws a pattern wrong, which changes far more than that, not
 * one stray module; the per-pattern tests in test/vector.test.ts cover those.
 */
const DIFFERING_LIMIT = 0.005;
const CHECK_WIDTH = 320;
/** Each compared pixel is the average of SUPERSAMPLE × SUPERSAMPLE drawn ones. */
export const SUPERSAMPLE = 4;

function loadSvg(markup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("The browser couldn't draw an SVG."));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  });
}

async function pixels(
  markup: string,
  width: number,
  height: number
): Promise<Uint8ClampedArray> {
  const image = await loadSvg(markup);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("The browser has no 2D canvas.");
  context.drawImage(image, 0, 0, width, height);
  return context.getImageData(0, 0, width, height).data;
}

/**
 * RGBA pixels `width` × `height`, each block of `factor` × `factor` averaged
 * into one: an image `factor` times smaller each way. `width` and `height`
 * must be multiples of `factor`.
 */
export function boxDownsample(
  data: ArrayLike<number>,
  width: number,
  height: number,
  factor: number
): Float32Array {
  const outWidth = width / factor;
  const outHeight = height / factor;
  if (!(Number.isInteger(outWidth) && Number.isInteger(outHeight))) {
    throw new Error("The drawing's size isn't a multiple of the block size.");
  }
  const out = new Float32Array(outWidth * outHeight * 4);
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / factor) * outWidth;
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to = (row + Math.floor(x / factor)) * 4;
      out[to] = (out[to] as number) + (data[from] as number);
      out[to + 1] = (out[to + 1] as number) + (data[from + 1] as number);
      out[to + 2] = (out[to + 2] as number) + (data[from + 2] as number);
      out[to + 3] = (out[to + 3] as number) + (data[from + 3] as number);
    }
  }
  const samples = factor * factor;
  for (let i = 0; i < out.length; i++) {
    out[i] = (out[i] as number) / samples;
  }
  return out;
}

/** The share of pixels that differ between two drawings of the same size. */
export function differingShare(
  a: ArrayLike<number>,
  b: ArrayLike<number>
): number {
  if (a.length !== b.length || a.length === 0) return 1;
  let differing = 0;
  for (let i = 0; i < a.length; i += 4) {
    const gap = Math.max(
      Math.abs((a[i] as number) - (b[i] as number)),
      Math.abs((a[i + 1] as number) - (b[i + 1] as number)),
      Math.abs((a[i + 2] as number) - (b[i + 2] as number)),
      Math.abs((a[i + 3] as number) - (b[i + 3] as number))
    );
    if (gap > CHANNEL_TOLERANCE) differing++;
  }
  return differing / (a.length / 4);
}

/** Whether two SVGs of the same aspect draw the same picture. */
export async function drawSame(
  original: string,
  copy: string,
  aspect: number
): Promise<{ same: boolean; differing: number }> {
  const width = CHECK_WIDTH * SUPERSAMPLE;
  const height = Math.max(1, Math.round(CHECK_WIDTH * aspect)) * SUPERSAMPLE;
  const [a, b] = await Promise.all([
    pixels(original, width, height),
    pixels(copy, width, height),
  ]);
  const differing = differingShare(
    boxDownsample(a, width, height, SUPERSAMPLE),
    boxDownsample(b, width, height, SUPERSAMPLE)
  );
  return { same: differing <= DIFFERING_LIMIT, differing };
}
