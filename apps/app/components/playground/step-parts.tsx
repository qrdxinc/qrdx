"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight, TickCircle } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import type * as React from "react";
import { useRef } from "react";
import { useQREditorStore } from "@/store/editor-store";
import type { Pane } from "./panes";
import { useDesignPaneStore } from "./panes";
import { STEPS, type Step, stepOfPane } from "./steps";
import { usePane } from "./use-pane";

/** The panel's body, the steps' tab panel. */
export const INSPECTOR_ID = "qx-pg-inspector";

/** The pane each step opens: Design opens the group last used, else the styles. */
export function useStepPane(): (step: Step) => Pane {
  const designPane = useDesignPaneStore((state) => state.pane);
  return (step) => {
    if (step === "content") return "content";
    if (step === "download") return "export";
    return designPane === "export" ? "style" : designPane;
  };
}

/**
 * The three moves, always in view at the top of the panel: Content, Design,
 * Download. A tab list (arrow keys, Home and End); the open step's line
 * glides under it, and Content shows a tick once the code has something to
 * open.
 */
export function StepHeader() {
  const t = useTranslations("editor.playground.steps");
  const { pane, go } = usePane();
  const paneFor = useStepPane();
  const hasContent = useQREditorStore((state) => state.value.trim() !== "");
  const listRef = useRef<HTMLDivElement>(null);
  const current = stepOfPane(pane);
  const index = STEPS.indexOf(current);

  const open = (step: Step) => {
    // Design again from Design: back to the styles (Generate's way out too)
    if (step === current && step !== "design") return;
    go(step === current ? "style" : paneFor(step));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === forward) next = (index + 1) % STEPS.length;
    else if (event.key === back)
      next = (index - 1 + STEPS.length) % STEPS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = STEPS.length - 1;
    if (next === null) return;
    event.preventDefault();
    go(paneFor(STEPS[next]));
    listRef.current
      ?.querySelector<HTMLButtonElement>(`[data-step="${STEPS[next]}"]`)
      ?.focus();
  };

  return (
    <div
      aria-label={t("label")}
      className="qx-pg-steps"
      onKeyDown={onKeyDown}
      ref={listRef}
      role="tablist"
      style={{ "--pg-step": index } as React.CSSProperties}
    >
      {STEPS.map((step, position) => {
        const selected = step === current;
        const done = step === "content" && hasContent && !selected;
        return (
          <button
            aria-controls={INSPECTOR_ID}
            // The number is drawn; the tab's name is the step's
            aria-label={t(step)}
            aria-selected={selected}
            className="qx-pg-step-tab"
            data-step={step}
            id={`qx-pg-step-${step}`}
            key={step}
            onClick={() => open(step)}
            role="tab"
            tabIndex={selected ? 0 : -1}
            type="button"
          >
            <span aria-hidden className="qx-pg-step-n" data-done={done || null}>
              {done ? <TickCircle variant="Bold" /> : position + 1}
            </span>
            <span>{t(step)}</span>
          </button>
        );
      })}
      <span aria-hidden className="qx-pg-steps-line" />
    </div>
  );
}

/** The hand-off at the end of a step: on to the next one. */
export function StepFooter({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  /** Quiet actions before the button (Save, Share on the last step). */
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("qx-pg-foot", className)}>
      {children}
      <Button
        className="qx-pg-next"
        onClick={onClick}
        type="button"
        variant="outline"
      >
        <span className="truncate">{label}</span>
        <ArrowRight aria-hidden className="size-4 shrink-0 rtl:-scale-x-100" />
      </Button>
    </div>
  );
}
