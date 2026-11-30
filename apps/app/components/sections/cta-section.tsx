import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { QRDX_QR_M } from "@/components/fx/qr-matrix";
import { LocaleLink } from "@/components/i18n/locale-link";
import { playgroundHref } from "@/lib/playground-links";
import { CtaGate } from "./cta-gate";
import { CtaPricingLink } from "./cta-pricing-link";
import { RAIL_INSET } from "./frame";
import { QuietBand } from "./section-strip";
import { SECTION_LEDE, SECTION_TITLE } from "./type-scale";

/** The sticker's code: a real 25 × 25 code, as one path (fx/qr-matrix.ts). */
const CODE_SIZE = QRDX_QR_M.length;
const CODE_PATH = QRDX_QR_M.map((row, y) =>
  Array.from(row, (cell, x) => (cell === "1" ? `M${x} ${y}h1v1h-1z` : "")).join(
    "",
  ),
).join("");

/**
 * The outer cells' ornament at rest: a printed sticker, a dashed cut line
 * around a real code, at a backdrop's ink. The animated version (the sticker
 * peeled onto a surface, then scanned) takes its place through `ornament`.
 */
function Sticker({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("grid place-items-center p-8", className)}>
      <div className="rounded-[10px] border border-dashed border-foreground/25 p-6 text-foreground/15">
        <svg
          viewBox={`0 0 ${CODE_SIZE} ${CODE_SIZE}`}
          className="size-30"
          shapeRendering="crispEdges"
        >
          <path d={CODE_PATH} fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

interface CTASectionProps {
  /** What the two outer cells show from lg; the sticker at rest without it. */
  ornament?: ReactNode;
}

/**
 * The closing row on marketing pages, after the quiet band: three ruled
 * cells rail to rail, no fill and no radius. The middle one holds the
 * section-size heading, one sentence, the editor and pricing (where the
 * plans are sold here: CtaPricingLink); the outer two
 * hold the sticker (from lg). The accent is on the action.
 */
export function CTASection({ ornament }: CTASectionProps) {
  const t = useTranslations("cta");
  const sides = ornament ?? <Sticker />;

  return (
    <CtaGate>
      <section id="cta" aria-labelledby="cta-heading" className="w-full">
        <QuietBand />
        <div className="border-y">
          <div
            className={cn(
              RAIL_INSET,
              "grid gap-px bg-border lg:grid-cols-[1fr_2fr_1fr]",
            )}
          >
            <div className="hidden bg-background lg:block">{sides}</div>
            <div className="flex flex-col items-center gap-4 bg-background px-6 py-14 text-center md:px-8">
              <h2 id="cta-heading" className={cn(SECTION_TITLE, "max-w-xl")}>
                {t("title")}
              </h2>
              <p className={cn(SECTION_LEDE, "max-w-[44ch]")}>{t("subtext")}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <Button asChild>
                  <LocaleLink href={playgroundHref()}>{t("button")}</LocaleLink>
                </Button>
                <CtaPricingLink>{t("secondary")}</CtaPricingLink>
              </div>
            </div>
            <div className="hidden bg-background lg:block">{sides}</div>
          </div>
        </div>
      </section>
    </CtaGate>
  );
}
