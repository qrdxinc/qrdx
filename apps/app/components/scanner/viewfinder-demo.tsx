"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useRef } from "react";
import { useStory } from "@/components/fx/use-story";

/**
 * The camera box before the camera starts: a real code (this page's own
 * address) sits in the viewfinder, the corner brackets close on it, a scan
 * line passes once and what it read pops up in a chip with the safety
 * preview's verdict. It loops while it's on screen; the scanner drops it for
 * good once the visitor starts the camera or scans a picture.
 */
export function ViewfinderDemo({
  sample,
  link,
}: {
  /** The code, drawn once on the server. */
  sample: ReactNode;
  /** What the code holds, as the chip shows it. */
  link: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const kinds = useTranslations("scanner.kinds");
  const verdicts = useTranslations("scanner.link.verdicts");
  // 0 brackets open, 1 they close, 2 the line passes, 3 the chip (the
  // finished frame).
  const { step } = useStory(ref, { holds: [600, 500, 1000, 2600] });
  return (
    <div aria-hidden className="qx-vf" data-step={step} ref={ref}>
      <div className="qx-vf-code">
        {sample}
        <i />
        <i />
        <i />
        <i />
        <b className="qx-vf-line" />
      </div>
      <p className="qx-vf-chip qx-pop" data-on={step === 3}>
        <span>{kinds("url")}</span>
        <code>{link}</code>
        <em>{verdicts("ok.title")}</em>
      </p>
    </div>
  );
}
