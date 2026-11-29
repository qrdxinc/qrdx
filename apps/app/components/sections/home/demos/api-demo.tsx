"use client";

import { API_HOST } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import { QRCodeSVG } from "qrdx";
import { useEffect, useRef, useState } from "react";
import { EASE_CLASS } from "@/components/mockups/motion";
import { buildQrImageUrl, qrOptionsSchema } from "@/lib/qr-image-url";
import { signalFeature } from "./demo-signals";
import { ControlBar, QrTile, Readout } from "./demo-ui";
import { useDemoLoop } from "./use-demo-loop";

// The request the demo types is a real image API call (lib/qr-image-url.ts
// builds it, as the docs and the MCP server do); the code on the right is
// the same renderer's output for it, and the lines that stream back are
// that code's own first tags, read from it once it has drawn.
const ARGS = { data: "https://qrdx.dev", fg: "#155dfc", body: "rounded" };
const options = qrOptionsSchema.parse(ARGS);
const { search } = new URL(buildQrImageUrl(options));
const REQUEST = `GET ${API_HOST}/v1/qr${search}`;

/** The response's lines: its first tags, then the tags that close it. */
const LINE_COUNT = 8;

const openTag = (el: Element) =>
  `<${el.tagName.toLowerCase()}${Array.from(el.attributes, (a) => ` ${a.name}="${a.value}"`).join("")}`;

/** The SVG's first tags as the renderer writes them (empty ones self-closed). */
function firstTags(svg: Element): string[] {
  const lines: string[] = [];
  const open: string[] = [];
  const walk = (el: Element) => {
    if (lines.length >= LINE_COUNT - 1) return;
    if (el.children.length === 0) {
      lines.push(`${openTag(el)}/>`);
      return;
    }
    lines.push(`${openTag(el)}>`);
    open.push(el.tagName.toLowerCase());
    for (const child of Array.from(el.children)) walk(child);
  };
  walk(svg);
  return [
    ...lines,
    open
      .reverse()
      .map((tag) => `</${tag}>`)
      .join(""),
  ];
}
const TYPE_MS = 40;
const LINE_MS = 80;
const STATUS_MS = 300;
/** The finished response holds this long before the request is typed again. */
const HOLD_MS = 3200;

const STEP_TYPED = REQUEST.length;
const STEP_STATUS = STEP_TYPED + 1;
const STEP_LINES = STEP_STATUS + LINE_COUNT;
const STEPS = STEP_LINES + 1;

/**
 * An API request returns an SVG: the request line is typed, 200 comes
 * back, the SVG's lines stream in while the code on the right fills in
 * the same order from the top, then it holds.
 */
export function ApiDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(STEP_LINES);
  const [response, setResponse] = useState<string[]>([]);

  useEffect(() => {
    const svg = codeRef.current?.querySelector("svg");
    if (svg) setResponse(firstTags(svg));
  }, []);

  useDemoLoop(
    ref,
    () => {
      const next = (step + 1) % STEPS;
      setStep(next);
      if (next === STEP_STATUS) signalFeature("api");
      if (next === 0) return 400;
      if (next < STEP_TYPED) return TYPE_MS;
      if (next === STEP_TYPED) return STATUS_MS;
      if (next < STEP_LINES) return LINE_MS;
      return HOLD_MS;
    },
    // The finished response shows first, for as long as it holds on the loop.
    { delay: HOLD_MS },
  );

  const typed = Math.min(STEP_TYPED, step);
  const status = step >= STEP_STATUS;
  const lines = Math.max(0, Math.min(LINE_COUNT, step - STEP_STATUS));
  // The drawing fills from the top, one band per response line.
  const drawn = Math.max(0, lines - 1) / (LINE_COUNT - 1);

  return (
    <div ref={ref} className="flex h-full flex-col">
      <div className="grid min-h-0 flex-1 gap-4 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6 sm:px-6">
        <div
          aria-live="off"
          className="flex min-w-0 flex-col gap-2 font-mono text-[11px] leading-5 sm:text-xs"
        >
          <p className="truncate text-foreground">
            {REQUEST.slice(0, typed)}
            {typed < STEP_TYPED && (
              <span
                aria-hidden="true"
                className="ml-px inline-block h-[1em] w-px translate-y-0.5 bg-foreground"
              />
            )}
          </p>
          <p
            className={cn(
              "flex items-center gap-2 text-muted-foreground transition-opacity duration-150",
              status ? "opacity-100" : "opacity-0",
            )}
          >
            <span className="text-primary">200</span>
            <span>image/svg+xml</span>
          </p>
          <ol className="flex flex-col text-muted-foreground">
            {response.map((line, index) => (
              <li
                // The lines are fixed once read, so their place is their key.
                key={index}
                className={cn(
                  "truncate transition-opacity duration-150",
                  index < lines ? "opacity-100" : "opacity-0",
                )}
              >
                {line}
              </li>
            ))}
          </ol>
        </div>
        <div className="flex items-start justify-center sm:justify-end">
          <div ref={codeRef} className="relative w-28 sm:w-32">
            <QrTile label="The SVG the request returns" className="w-full">
              <QRCodeSVG
                value={options.data}
                size={options.size}
                level={options.level}
                fgColor={options.fg}
                bgColor={options.bg}
                bodyPattern={options.body}
                cornerEyePattern={options.eye}
                cornerEyeDotPattern={options.dot}
              />
            </QrTile>
            {/* The part not yet returned, covered from the bottom up. */}
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0 rounded-b-2xl bg-background/90 transition-[height] duration-150 motion-reduce:transition-none",
                EASE_CLASS,
              )}
              style={{ height: `${Math.round((1 - drawn) * 100)}%` }}
            />
          </div>
        </div>
      </div>
      <ControlBar className="justify-between">
        <Readout>image api</Readout>
        <Readout>
          {lines >= LINE_COUNT
            ? "svg · ready"
            : status
              ? "svg · streaming"
              : "request"}
        </Readout>
      </ControlBar>
    </div>
  );
}
