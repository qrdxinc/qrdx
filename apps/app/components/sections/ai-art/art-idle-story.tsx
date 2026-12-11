"use client";

import { TickCircle } from "iconsax-reactjs";
import { type ReactNode, useRef } from "react";
import { QrReveal } from "@/components/fx/qr-reveal";
import { useStory } from "@/components/fx/use-story";

export interface ArtIdleExample {
  id: string;
  src: string;
  caption: string;
}

/** A scene's steps: the code draws, it rests, the art sweeps over, the check. */
const PHASES = 4;
const HOLDS = [900, 500, 1100, 2400];

/**
 * The studio's result square before the visitor has made anything: the plain
 * code (the page's address, as the art pipeline draws it) draws itself in,
 * one of the real examples painted from it resolves over it along the
 * diagonal, and a tick says it scans (each example does: tests/lib/
 * ai-art-scene-examples.test.ts). Then the next example. The result panel
 * drops it for good the moment the visitor types or picks anything.
 */
export function ArtIdleStory({
  code,
  examples,
  labels,
}: {
  /** The plain code, drawn once on the server. */
  code: ReactNode;
  examples: ArtIdleExample[];
  labels: { example: string; scans: string; label: string };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const holds = examples.flatMap(() => HOLDS);
  const { step, playing } = useStory(ref, { holds, startDelay: 1200 });
  const scene = Math.floor(step / PHASES);
  const phase = step % PHASES;
  const active = examples[scene];

  return (
    <div aria-label={labels.label} className="qx-art-idle" ref={ref} role="img">
      <QrReveal
        className="qx-art-idle-code"
        rows={37}
        state={phase === 0 && playing ? "draw" : "shown"}
      >
        {code}
      </QrReveal>
      {examples.map((example, index) => (
        <img
          alt=""
          className="qx-art-idle-pic qx-diag"
          data-move={playing || undefined}
          data-on={index === scene && phase >= 2}
          decoding="async"
          height={512}
          key={example.id}
          loading="lazy"
          src={example.src}
          width={512}
        />
      ))}
      <span className="qx-art-idle-tag">{labels.example}</span>
      <div className="qx-art-idle-foot">
        <span className="qx-swap" data-on={phase >= 2}>
          {active?.caption}
        </span>
        <span className="qx-chip qx-pop" data-on={phase >= 3}>
          <TickCircle variant="Bold" />
          {labels.scans}
        </span>
      </div>
    </div>
  );
}
