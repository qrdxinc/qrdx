"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { Edit2, TickCircle } from "iconsax-reactjs";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrdx";
import { useEffect, useRef, useState } from "react";
import { DURATION, EASE } from "@/components/mockups/motion";
import { PhoneFrame } from "@/components/mockups/phone-frame";
import {
  ControlBar,
  ExampleTag,
  Paper,
  PointerDot,
  Readout,
  Stage,
} from "./demo-ui";
import { PRINTED_CODE } from "./product-code";
import { loopClock, useIdleLoop } from "./use-idle-loop";

// The one thing a dynamic code can show and a static one cannot: the printed
// code on the left is drawn once by the engine and never redrawn, while the
// destination on the right is edited and the phone opens somewhere else.
// Left alone, the demo edits the destination itself: the pointer presses
// Change, the path is retyped, Save is pressed, the page swaps. The moment
// the visitor touches it, the loop stops and Change is theirs.

/** Example destinations for one printed code: a café's pages. */
const SITE = "yourcafe.com";
const DESTINATIONS = [
  {
    path: "/menu",
    title: "Summer menu",
    rows: [
      ["Iced latte", "4.50"],
      ["Peach tart", "5.00"],
      ["Lemonade", "3.50"],
    ],
  },
  {
    path: "/brunch",
    title: "Weekend brunch",
    rows: [
      ["Shakshuka", "9.00"],
      ["Granola bowl", "7.50"],
      ["Flat white", "3.80"],
    ],
  },
  {
    path: "/events",
    title: "This week",
    rows: [
      ["Live jazz", "Fri 8 pm"],
      ["Open mic", "Thu"],
      ["Quiz night", "Sun"],
    ],
  },
] as const;

const HOLD_MS = 2500;
const PRESS_MS = 150;
const CHAR_MS = 40;

type Phase = "hold" | "press" | "edit" | "save";

const next = (index: number) => (index + 1) % DESTINATIONS.length;

export function PrintedOnceDemo() {
  const t = useTranslations("dynamicQrCode.demos.printedOnce");
  const ref = useRef<HTMLDivElement>(null);
  const { playing, touched, reduce } = useIdleLoop(ref);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("hold");
  const [typed, setTyped] = useState("");
  const indexRef = useRef(0);
  const destination = DESTINATIONS[index] ?? DESTINATIONS[0];
  const editing = phase === "edit" || phase === "save";

  useEffect(() => {
    if (!playing) return;
    const clock = loopClock();
    (async () => {
      while (!clock.cancelled) {
        await clock.wait(HOLD_MS);
        if (clock.cancelled) return;
        const current = indexRef.current;
        const from = DESTINATIONS[current]?.path ?? "/";
        const to = DESTINATIONS[next(current)]?.path ?? "/";
        setPhase("press");
        await clock.wait(PRESS_MS);
        setPhase("edit");
        // Retype the path after the slash: delete, then type the new one.
        for (let length = from.length; length >= 1; length--) {
          setTyped(from.slice(0, length));
          await clock.wait(CHAR_MS);
        }
        for (let length = 2; length <= to.length; length++) {
          setTyped(to.slice(0, length));
          await clock.wait(CHAR_MS);
        }
        setPhase("save");
        await clock.wait(PRESS_MS);
        if (clock.cancelled) return;
        indexRef.current = next(current);
        setIndex(indexRef.current);
        setPhase("hold");
      }
    })();
    return () => {
      clock.cancel();
      setPhase("hold");
    };
  }, [playing]);

  const change = () => {
    indexRef.current = next(indexRef.current);
    setIndex(indexRef.current);
    setPhase("hold");
  };

  return (
    <div ref={ref} className="flex h-full flex-col">
      <Stage className="items-center justify-center gap-4 px-6 pt-10 pb-8 sm:flex-row sm:gap-8 md:px-8">
        <ExampleTag>{t("example")}</ExampleTag>
        <div className="flex shrink-0 flex-col items-center gap-2">
          <Paper label={t("label")} className="w-28 sm:w-36">
            <QRCodeSVG {...PRINTED_CODE} size={144} />
            <span className="text-[10px] font-medium text-neutral-600">
              {t("caption")}
            </span>
          </Paper>
          <Readout>{t("printedOnce")}</Readout>
          <Readout>{t("sameCode", { count: DESTINATIONS.length })}</Readout>
        </div>

        {/* The hop from the code to the page: down when stacked, across beside. */}
        <span
          aria-hidden="true"
          className="h-6 w-px shrink-0 bg-foreground/25 sm:h-px sm:w-10"
        />

        <PhoneFrame className="w-[96px] shrink-0 sm:w-[128px]">
          <div className="flex h-full flex-col bg-background">
            <div className="mx-1 mt-0.5 flex h-4 items-center justify-center rounded-full bg-muted px-1">
              <span className="whitespace-nowrap text-[6.5px] leading-none text-foreground">
                {SITE}
              </span>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={destination.path}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: DURATION.base, ease: EASE }}
                aria-hidden="true"
                className="flex flex-1 flex-col gap-1.5 p-1.5"
              >
                <div className="aspect-[16/10] rounded-sm bg-foreground/[0.07]" />
                <p className="text-[8px] font-semibold leading-none">
                  {destination.title}
                </p>
                <div className="flex flex-col gap-1">
                  {destination.rows.map(([item, price]) => (
                    <div
                      key={item}
                      className="flex items-center justify-between gap-1 whitespace-nowrap border-b border-border/60 pb-0.5 text-[6.5px]"
                    >
                      <span className="text-foreground/80">{item}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {price}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </PhoneFrame>
      </Stage>

      <ControlBar className="gap-2 sm:gap-4">
        <Readout className="shrink-0">{t("opens")}</Readout>
        {/* Announced only when the visitor changes it, never on the loop. */}
        <span
          aria-live={touched ? "polite" : "off"}
          className={cn(
            "min-w-0 flex-1 truncate font-mono text-[11px] text-foreground sm:text-xs",
            editing && "border-b border-primary",
          )}
        >
          {SITE}
          {editing ? typed : destination.path}
          {editing && (
            <span
              aria-hidden="true"
              className="ml-px inline-block h-3 w-px translate-y-0.5 bg-foreground"
            />
          )}
        </span>
        <span className="relative shrink-0">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={editing ? t("saveLabel") : t("changeLabel")}
            // On phones the icon alone keeps the whole link in view.
            className="size-8 px-0 sm:w-auto sm:px-3"
            onClick={change}
          >
            {editing ? (
              <TickCircle aria-hidden="true" className="size-3.5" />
            ) : (
              <Edit2 aria-hidden="true" className="size-3.5" />
            )}
            <span className="hidden sm:inline">
              {editing ? t("save") : t("change")}
            </span>
          </Button>
          <PointerDot pressing={phase === "press" || phase === "save"} />
        </span>
      </ControlBar>
    </div>
  );
}
