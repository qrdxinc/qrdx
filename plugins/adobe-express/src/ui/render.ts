// Drawing in the panel (browser only): the PNG that goes into the document,
// the scan score, and logos copied into the page so the PNG never loses one
// to a blocked cross-origin request without saying so.

import {
  getQRAsCanvas,
  getScanScore,
  type QRCodeProps,
  resolveQRCodeProps,
  type ScanScoreResult,
} from "qrdx";

export interface Png {
  blob: Blob;
  /** Pixels across and down */
  width: number;
  height: number;
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The browser couldn't make a PNG of the code."));
    }, "image/png");
  });
}

/** The code as a PNG, its code `pixels` across (a frame adds to that). */
export async function renderPng(
  props: QRCodeProps,
  pixels: number
): Promise<Png> {
  const canvas = (await getQRAsCanvas(
    resolveQRCodeProps({ ...props, size: pixels }),
    "image/png",
    true
  )) as HTMLCanvasElement;
  try {
    const blob = await canvasBlob(canvas);
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    canvas.remove();
  }
}

// async, so a design qrdx can't draw rejects rather than throwing in an effect
export async function scanScore(props: QRCodeProps): Promise<ScanScoreResult> {
  return await getScanScore(resolveQRCodeProps(props));
}

/** The code as a PNG data URL, its code `pixels` across. */
export async function renderPngDataUrl(
  props: QRCodeProps,
  pixels: number
): Promise<string> {
  const png = await renderPng(props, pixels);
  return await readAsDataUrl(png.blob);
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * The image at `url` as a data URL, so drawing it never needs the network
 * again; throws with what went wrong when it can't be read.
 */
export async function inlineImage(url: string): Promise<string> {
  if (url.startsWith("data:")) return url;
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(
      `Couldn't load the logo from ${new URL(url, location.href).host} (blocked or offline).`
    );
  }
  if (!response.ok) {
    throw new Error(`Couldn't load the logo (HTTP ${response.status}).`);
  }
  const blob = await response.blob();
  if (!blob.type.startsWith("image/")) {
    throw new Error("The logo's address doesn't point to an image.");
  }
  return readAsDataUrl(blob);
}
