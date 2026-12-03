// The panel's own check of a vector copy before it's inserted: both SVGs
// drawn on canvases at the same size and compared pixel by pixel. The
// flattener is tested against every pattern qrdx draws (test/vector.test.ts),
// and this catches what the tests can't: a design nobody tried.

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

/** The share of pixels that differ between two drawings of the same size. */
export function differingShare(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray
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
  const width = CHECK_WIDTH;
  const height = Math.max(1, Math.round(CHECK_WIDTH * aspect));
  const [a, b] = await Promise.all([
    pixels(original, width, height),
    pixels(copy, width, height),
  ]);
  const differing = differingShare(a, b);
  return { same: differing <= DIFFERING_LIMIT, differing };
}
