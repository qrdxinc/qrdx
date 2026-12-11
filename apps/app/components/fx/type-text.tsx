"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useEffect, useRef } from "react";

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * Text that types itself in, for a story's prompt or request line. The whole
 * text is laid out (hidden) underneath, so the box never changes size while
 * it types, and screen readers get the whole text once. The server HTML is
 * the whole text; typing starts only when `state` turns to "typing".
 * Phones (coarse pointers) print whole words; reduced motion shows it whole.
 */
export function TypeText({
  text,
  state,
  speed = 32,
  className,
}: {
  text: string;
  /** "empty" before it starts, "typing" while it types, "full" when done. */
  state: "empty" | "typing" | "full";
  /** Milliseconds a character. */
  speed?: number;
  className?: string;
}) {
  const live = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = live.current;
    if (!el) return;
    if (state !== "typing") {
      el.textContent = state === "empty" ? "" : text;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = text;
      return;
    }
    const byWord = window.matchMedia("(pointer: coarse)").matches;
    // Words keep their trailing space so the line wraps as the ghost does.
    const pieces = byWord ? (text.match(/\S+\s*/g) ?? [text]) : [...text];
    const wait = byWord ? speed * 4 : speed;
    let index = 0;
    el.textContent = "";
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      index += 1;
      el.textContent = pieces.slice(0, index).join("");
      if (index < pieces.length) timer = setTimeout(tick, wait);
    };
    timer = setTimeout(tick, wait);
    return () => clearTimeout(timer);
  }, [state, text, speed]);

  return (
    <span className={cn("qx-type", className)} data-state={state}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="qx-type-box">
        <span className="qx-type-ghost">{text}</span>
        <span className="qx-type-live">
          {/* Written by the effect, so React never diffs what it types. */}
          <span
            // biome-ignore lint/security/noDangerouslySetInnerHtml: the text, escaped
            dangerouslySetInnerHTML={{ __html: escapeHtml(text) }}
            ref={live}
          />
          <i className="qx-caret" />
        </span>
      </span>
    </span>
  );
}
