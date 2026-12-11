"use client";

import { type ReactNode, useRef } from "react";
import { useStory } from "@/components/fx/use-story";

export interface ScanSafetyLabels {
  kind: string;
  checking: string;
  endsUpAt: string;
  redirects: string;
  verdict: string;
  verdictBody: string;
  checkedWith: string;
}

/** Which listed step each moment of the preview shows (-1: none). */
const ACTIVE = [-1, 0, 1, 1, 2, -1];

/**
 * "A safety preview for every link": the page's steps beside the preview
 * itself, played once when it comes into view (again on the next visit): a
 * scanned link shows first, the scanner checks where it goes, where it ends
 * up, the verdict, and what checked it; the step being shown lights in the
 * list. The server HTML is the finished preview.
 */
export function ScanSafety({
  items,
  link,
  end,
  labels,
}: {
  items: ReactNode[];
  /** The scanned link and where it ends up. */
  link: string;
  end: string;
  labels: ScanSafetyLabels;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { step, playing } = useStory(ref, {
    holds: [300, 900, 1300, 900, 1000, 1200],
    loop: false,
    threshold: 0.3,
  });
  const active = playing ? (ACTIVE[step] ?? -1) : -1;
  return (
    <div className="qx-split qx-safety" ref={ref}>
      <ol className="qx-steps">
        {items.map((item, index) => (
          <li data-active={index === active || undefined} key={index}>
            <span aria-hidden>{String(index + 1).padStart(2, "0")}</span>
            <p>{item}</p>
          </li>
        ))}
      </ol>
      <div aria-hidden className="qx-split-panel">
        <div className="qx-preview">
          <p className="qx-preview-link qx-pop" data-on={step >= 1}>
            <span>{labels.kind}</span>
            <code dir="ltr">{link}</code>
          </p>
          <div className="qx-preview-check">
            <span className="qx-shimmer qx-swap" data-on={step === 2}>
              {labels.checking}
            </span>
            <span className="qx-swap" data-on={step >= 3}>
              {labels.endsUpAt} <code dir="ltr">{end}</code>
              <small>{labels.redirects}</small>
            </span>
          </div>
          <div className="qx-preview-verdict qx-pop" data-on={step >= 4}>
            <b>{labels.verdict}</b>
            <span>{labels.verdictBody}</span>
          </div>
          <p className="qx-preview-by qx-swap" data-on={step >= 5}>
            {labels.checkedWith}
          </p>
        </div>
      </div>
    </div>
  );
}
