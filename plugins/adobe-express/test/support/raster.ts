// SVG to pixels in Node, with resvg (the browser does this with a canvas in
// the panel's own check, src/ui/compare.ts).

import { Resvg } from "@resvg/resvg-js";

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** The SVG drawn `width` pixels across on `background` (none: transparent). */
export function rasterize(
  svg: string,
  width: number,
  background?: string
): Pixels {
  const rendered = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    ...(background && { background }),
  }).render();
  return {
    data: new Uint8ClampedArray(rendered.pixels),
    width: rendered.width,
    height: rendered.height,
  };
}
