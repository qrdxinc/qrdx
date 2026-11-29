"use client";

import { cn } from "@repo/design-system/lib/utils";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import { RAIL_INSET } from "@/components/sections/frame";
import still from "@/generated/ascii/blog-header.still";

const source = () =>
  import("@/generated/ascii/blog-header").then((m) => m.default);

/**
 * The blog's one animation, in the row that closes its hero: three printed
 * things, a card, a poster and a label, each with a real code for qrdx.dev,
 * one of them resolving at a time (generated/ascii/blog-header). The set is
 * drawn at its own size; a narrower window shows whole things only, never a
 * sliver: the poster alone on phones, the poster and the label from md, all
 * three from xl. The offsets are the middle of what each window shows, in
 * the set's own pixels (poster 448–564, label 720–1120, the set 1232 wide).
 */
export function BlogPrinted() {
  return (
    <div aria-hidden className={cn(RAIL_INSET, "py-8")}>
      <div
        className="relative mx-auto max-w-[26rem] overflow-hidden md:max-w-[60rem] xl:max-w-none"
        style={{ height: still.rows * still.cellH }}
      >
        <div className="absolute top-0 left-1/2 -ml-[506px] md:-ml-[784px] xl:-ml-[616px]">
          <AsciiFrames source={source} still={still} />
        </div>
      </div>
    </div>
  );
}
