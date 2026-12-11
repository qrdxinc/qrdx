"use client";

import { TickCircle } from "iconsax-reactjs";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { QrReveal } from "@/components/fx/qr-reveal";
import { TypeText } from "@/components/fx/type-text";
import { useStory } from "@/components/fx/use-story";

export interface McpStoryPart {
  prompt: string;
  /** Index of the prompt's card in the gallery below (data-mcp-prompt). */
  card: number;
  args: string;
  /** The code the call returns, drawn once by the engine on the server. */
  code: ReactNode;
}

export interface McpStoryLabels {
  /** The tool the assistant calls (design_qr). */
  tool: string;
  window: string;
  connected: string;
  calling: string;
  called: string;
  score: string;
  files: string;
  label: string;
}

/** A scene's steps: the empty box, the prompt typing, the call, the answer. */
const PHASES = 4;
const TYPE_SPEED = 30;

/**
 * The /mcp hero's picture: an assistant's chat that sends one of the page's
 * prompts, calls design_qr ("calling…" with a light passing over it) and
 * shows the code that comes back drawing itself in, with its scan score.
 * Three prompts in turn. Every scene sits in the same grid cell, so the
 * window is as tall as the tallest and never changes size; the server HTML is
 * the last scene, finished. The gallery card of the prompt being typed gets
 * a soft highlight (data-live).
 */
export function McpStory({
  parts,
  labels,
}: {
  parts: McpStoryPart[];
  labels: McpStoryLabels;
}) {
  const ref = useRef<HTMLElement>(null);
  const holds = useMemo(
    () =>
      parts.flatMap((part) => [
        500,
        part.prompt.length * TYPE_SPEED + 500,
        1300,
        2800,
      ]),
    [parts],
  );
  const { step, playing } = useStory(ref, { holds, startDelay: 1600 });
  const scene = Math.floor(step / PHASES);
  const phase = step % PHASES;

  // The prompt's card in the gallery lights while its prompt is typed.
  const card = parts[scene]?.card;
  useEffect(() => {
    if (!playing) return;
    const cards = document.querySelectorAll<HTMLElement>("[data-mcp-prompt]");
    for (const el of cards) {
      if (Number(el.dataset.mcpPrompt) === card) el.dataset.live = "";
      else delete el.dataset.live;
    }
  }, [card, playing]);

  return (
    <figure aria-label={labels.label} className="qx-chat" ref={ref}>
      <div aria-hidden className="qx-chat-bar">
        <i />
        <i />
        <i />
        <span>{labels.window}</span>
        <b>
          <i />
          {labels.connected}
        </b>
      </div>
      <div className="qx-chat-body">
        {parts.map((part, index) => {
          const on = index === scene;
          const p = on ? phase : PHASES - 1;
          return (
            <div
              aria-hidden={on ? undefined : true}
              className="qx-chat-scene"
              data-on={on}
              key={part.prompt}
            >
              <p
                className="qx-chat-ask"
                data-draft={(on && p < 2) || undefined}
              >
                <TypeText
                  speed={TYPE_SPEED}
                  state={!on || p >= 2 ? "full" : p === 1 ? "typing" : "empty"}
                  text={part.prompt}
                />
              </p>
              <div className="qx-chat-call qx-pop" data-on={p >= 2}>
                <i aria-hidden data-busy={p === 2 || undefined} />
                <code dir="ltr">{labels.tool}</code>
                <span className="qx-chat-status">
                  <span className="qx-shimmer qx-swap" data-on={p === 2}>
                    {labels.calling}
                  </span>
                  <span className="qx-swap" data-on={p !== 2}>
                    {labels.called}
                  </span>
                </span>
                <span className="qx-chat-args" dir="ltr">
                  {part.args}
                </span>
              </div>
              <div className="qx-chat-answer">
                <QrReveal
                  className="qx-chat-code"
                  rows={37}
                  state={p < 3 ? "hidden" : on && playing ? "draw" : "shown"}
                >
                  {part.code}
                </QrReveal>
                <div className="qx-chat-meta">
                  <span className="qx-chat-score qx-pop" data-on={p >= 3}>
                    <TickCircle aria-hidden variant="Bold" />
                    {labels.score}
                  </span>
                  <span className="qx-chat-files qx-swap" data-on={p >= 3}>
                    {labels.files}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
