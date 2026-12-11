"use client";

import { TickCircle } from "iconsax-reactjs";
import { type ReactNode, useRef } from "react";
import { QrReveal } from "@/components/fx/qr-reveal";
import { TypeText } from "@/components/fx/type-text";
import { useStory } from "@/components/fx/use-story";

/** The image files a call returns, in the order the tool lists them. */
const FILES = ["PNG", "SVG", "WebP", "TIFF", "EPS"];

/**
 * "Three steps, then just ask" as three cells with a small picture each,
 * played once in order when the row comes into view (again on the next
 * visit): the add command types in and QRdx shows as connected, a prompt
 * types, the code draws in and its files arrive one by one. The server HTML
 * is all three finished.
 */
export function McpSteps({
  steps,
  command,
  prompt,
  code,
  connected,
}: {
  steps: { title: string; body: string }[];
  /** The one-line add command (Claude Code's). */
  command: string;
  /** One of the page's prompts. */
  prompt: string;
  /** The code that comes back, drawn by the engine on the server. */
  code: ReactNode;
  connected: string;
}) {
  const ref = useRef<HTMLOListElement>(null);
  // 0 nothing yet, 1 command typing, 2 connected, 3 prompt typing, 4 code
  // drawing, 5-9 the files one by one (the last step is everything done).
  const holds = [
    300,
    command.length * 22 + 300,
    600,
    prompt.length * 26 + 300,
    900,
    140,
    140,
    140,
    140,
    1000,
  ];
  const { step, playing } = useStory(ref, { holds, loop: false });
  const files = step >= 5 ? step - 4 : 0;
  return (
    <ol className="qx-msteps" ref={ref}>
      {steps.map((item, index) => (
        <li key={item.title}>
          <span aria-hidden className="qx-num">
            {String(index + 1).padStart(2, "0")}
          </span>
          <h3>{item.title}</h3>
          <p>{item.body}</p>
          <div aria-hidden className="qx-msteps-pic">
            {index === 0 && (
              <>
                <code className="qx-msteps-line">
                  <span className="qx-msteps-dollar">$</span>
                  <TypeText
                    speed={22}
                    state={
                      step === 0 ? "empty" : step === 1 ? "typing" : "full"
                    }
                    text={command}
                  />
                </code>
                <span className="qx-chip qx-pop" data-on={step >= 2}>
                  <TickCircle variant="Bold" />
                  {connected}
                </span>
              </>
            )}
            {index === 1 && (
              <p className="qx-chat-ask">
                <TypeText
                  speed={26}
                  state={step < 3 ? "empty" : step === 3 ? "typing" : "full"}
                  text={prompt}
                />
              </p>
            )}
            {index === 2 && (
              <div className="qx-msteps-back">
                <QrReveal
                  rows={33}
                  state={
                    step < 4
                      ? "hidden"
                      : step === 4 && playing
                        ? "draw"
                        : "shown"
                  }
                >
                  {code}
                </QrReveal>
                <ul>
                  {FILES.map((file, at) => (
                    <li className="qx-pop" data-on={at < files} key={file}>
                      {file}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
