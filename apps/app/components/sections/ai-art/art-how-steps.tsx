"use client";

import { TickCircle } from "iconsax-reactjs";
import { type ReactNode, useRef } from "react";
import { QrReveal } from "@/components/fx/qr-reveal";
import { TypeText } from "@/components/fx/type-text";
import { useStory } from "@/components/fx/use-story";

/**
 * "How AI QR art works" as three cells with a picture each, played once in
 * order when the row comes into view: the link types and its plain code
 * draws, a real example resolves over that code, and a phone camera's
 * brackets close on it as it reads back to the link. The server HTML is all
 * three finished.
 */
export function ArtHowSteps({
  steps,
  code,
  art,
  link,
  decoded,
}: {
  steps: { title: string; description: string }[];
  /** The plain code, drawn once on the server. */
  code: ReactNode;
  /** One real example painted from that code. */
  art: string;
  /** The link the code holds, as the field shows it. */
  link: string;
  decoded: string;
}) {
  const ref = useRef<HTMLOListElement>(null);
  // 0 nothing, 1 link types, 2 code draws, 3 art resolves, 4 read back.
  const holds = [300, link.length * 40 + 300, 900, 1200, 1400];
  const { step, playing } = useStory(ref, { holds, loop: false });
  return (
    <ol className="qx-msteps qx-ahow" ref={ref}>
      {steps.map((item, index) => (
        <li key={item.title}>
          <span aria-hidden className="qx-num">
            {String(index + 1).padStart(2, "0")}
          </span>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          <div aria-hidden className="qx-msteps-pic qx-ahow-pic">
            {index === 0 && (
              <>
                <code className="qx-msteps-line">
                  <TypeText
                    speed={40}
                    state={
                      step === 0 ? "empty" : step === 1 ? "typing" : "full"
                    }
                    text={link}
                  />
                </code>
                <QrReveal
                  className="qx-ahow-code"
                  rows={37}
                  state={
                    step < 2
                      ? "hidden"
                      : step === 2 && playing
                        ? "draw"
                        : "shown"
                  }
                >
                  {code}
                </QrReveal>
              </>
            )}
            {index === 1 && (
              <div className="qx-ahow-stack">
                {code}
                <img
                  alt=""
                  className="qx-diag"
                  data-move={playing || undefined}
                  data-on={step >= 3}
                  decoding="async"
                  height={512}
                  loading="lazy"
                  src={art}
                  width={512}
                />
              </div>
            )}
            {index === 2 && (
              <div className="qx-ahow-read" data-on={step >= 4}>
                <img
                  alt=""
                  decoding="async"
                  height={512}
                  loading="lazy"
                  src={art}
                  width={512}
                />
                <i />
                <i />
                <i />
                <i />
                <span className="qx-chip qx-pop" data-on={step >= 4}>
                  <TickCircle variant="Bold" />
                  {decoded}
                </span>
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
