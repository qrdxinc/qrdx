"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import {
  createElement,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CopyButton } from "@/components/sections/integrations/code-snippet";
import {
  countNodes,
  parseSvg,
  type SvgNode,
  svgLines,
  viewBoxOf,
} from "./api-response";
import { ControlBar, CornerLabel, Readout, Stage } from "./demo-ui";
import { loopClock, useIdleLoop } from "./use-idle-loop";

// A request to the image API and what comes back: the request line is typed,
// the status appears, then the response's elements stream down the left cell
// while the same elements draw the code in the right cell, in the order the
// engine wrote them. The response is the real one: the page renders it on
// the server through the same function the API answers with. Left alone the
// demo repeats; touched, it holds the finished response, with the URL to copy.

interface ApiRequestDemoProps {
  /** The image URL the request fetches, to copy. */
  url: string;
  /** The request line, "GET /v1/qr?data=…". */
  request: string;
  /** The API's SVG response for that request. */
  response: string;
  /** "29×29": modules across the code in the response. */
  modules: string;
}

const CHAR_MS = 40;
const STATUS_MS = 300;
const STEP_MS = 80;
const STEPS = 24;
const HOLD_MS = 4000;
/** Lines of the response the left cell shows at a time. */
const WINDOW = 7;

/** React props from the element's attributes (fill-rule → fillRule). */
function propsOf(attrs: Record<string, string>): Record<string, string> {
  const props: Record<string, string> = {};
  for (const [name, value] of Object.entries(attrs)) {
    if (name === "xmlns") continue;
    props[name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
  }
  return props;
}

/**
 * The elements revealed so far, the modules of the latest step in the
 * accent. Modules are the shapes inside a group; the background rect
 * before them never takes the accent.
 */
function drawn(
  node: SvgNode,
  revealed: number,
  liveFrom: number,
  inGroup = false,
): ReactNode {
  if (node.n >= revealed) return null;
  const props = propsOf(node.attrs);
  if (inGroup && node.n >= liveFrom) props.fill = "var(--primary)";
  return createElement(
    node.tag,
    { ...props, key: node.n },
    node.children.length
      ? node.children.map((child) =>
          drawn(child, revealed, liveFrom, inGroup || node.tag === "g"),
        )
      : undefined,
  );
}

export function ApiRequestDemo({
  url,
  request,
  response,
  modules,
}: ApiRequestDemoProps) {
  const t = useTranslations("qrCodeApi.demo");
  const ref = useRef<HTMLDivElement>(null);
  const { playing } = useIdleLoop(ref);
  const tree = useMemo(() => parseSvg(response), [response]);
  const total = useMemo(() => countNodes(tree), [tree]);
  const lines = useMemo(() => svgLines(tree), [tree]);
  const svg = tree.children.find((child) => child.tag === "svg");
  const kilobytes = (response.length / 1024).toFixed(0);

  // The resting state is the finished request: the server renders it, and
  // reduced motion and a touch hold it.
  const [typed, setTyped] = useState(request.length);
  const [status, setStatus] = useState(true);
  const [revealed, setRevealed] = useState(total);
  const [liveFrom, setLiveFrom] = useState(Number.POSITIVE_INFINITY);

  useEffect(() => {
    if (!playing) return;
    const clock = loopClock();
    const chunk = Math.ceil(total / STEPS);
    (async () => {
      while (!clock.cancelled) {
        // The last response stays drawn while the next request is typed;
        // it clears when the new one starts to arrive.
        setTyped(0);
        setStatus(false);
        setLiveFrom(Number.POSITIVE_INFINITY);
        for (let length = 1; length <= request.length; length++) {
          setTyped(length);
          await clock.wait(CHAR_MS);
        }
        if (clock.cancelled) return;
        await clock.wait(STATUS_MS);
        setStatus(true);
        await clock.wait(STATUS_MS);
        setRevealed(0);
        for (let shown = chunk; shown < total + chunk; shown += chunk) {
          const upTo = Math.min(shown, total);
          setLiveFrom(upTo - chunk);
          setRevealed(upTo);
          await clock.wait(STEP_MS);
        }
        setLiveFrom(Number.POSITIVE_INFINITY);
        await clock.wait(HOLD_MS);
      }
    })();
    return () => {
      clock.cancel();
      setTyped(request.length);
      setStatus(true);
      setRevealed(total);
      setLiveFrom(Number.POSITIVE_INFINITY);
    };
  }, [playing, request.length, total]);

  const streaming = status && revealed < total;
  const shownLines = lines.slice(Math.max(0, revealed - WINDOW), revealed);

  return (
    <div ref={ref} className="grid gap-px bg-border lg:grid-cols-2">
      <div className="flex min-w-0 flex-col bg-background">
        <Stage className="gap-4 px-6 pt-8 pb-6 font-mono text-xs md:px-8">
          <Readout>{t("request")}</Readout>
          <p className="min-h-[2lh] break-all leading-relaxed text-foreground">
            {request.slice(0, typed)}
            {typed < request.length && (
              <span
                aria-hidden="true"
                className="ml-px inline-block h-3 w-px translate-y-0.5 bg-foreground"
              />
            )}
          </p>
          <p
            className={cn(
              "leading-relaxed text-foreground transition-opacity duration-150",
              status ? "opacity-100" : "opacity-0",
            )}
          >
            {t("status", { kilobytes })}
          </p>
          <Readout>{t("response")}</Readout>
          <ol
            aria-hidden="true"
            className="flex h-[7lh] flex-col justify-end overflow-hidden leading-relaxed text-muted-foreground"
          >
            {shownLines.map((line, i) => (
              <li
                key={`${revealed}-${i}`}
                className={cn(
                  "truncate",
                  i === shownLines.length - 1 && streaming && "text-primary",
                )}
              >
                {line}
              </li>
            ))}
          </ol>
        </Stage>
        <ControlBar className="justify-between">
          <Readout>
            {t("elements", { shown: Math.min(revealed, total), total })}
          </Readout>
          <CopyButton text={url} label={t("urlLabel")} />
        </ControlBar>
      </div>
      <div className="relative flex min-w-0 flex-col bg-background">
        <CornerLabel className="absolute top-4 right-6">SVG</CornerLabel>
        <CornerLabel className="absolute bottom-4 left-6">
          {modules}
        </CornerLabel>
        <Stage className="items-center justify-center px-6 py-10 md:px-8">
          <svg
            viewBox={viewBoxOf(tree)}
            role="img"
            aria-label={t("codeLabel")}
            className="aspect-square w-44 bg-white ring-1 ring-black/10 sm:w-52"
            shapeRendering="crispEdges"
          >
            {svg?.children.map((child) => drawn(child, revealed, liveFrom))}
          </svg>
        </Stage>
      </div>
    </div>
  );
}
