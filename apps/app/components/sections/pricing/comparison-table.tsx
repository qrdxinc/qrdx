import { Tick } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { Minus } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { RAIL_INSET } from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import {
  FRAME_LABEL,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { PLAN_NAMES, type Plan } from "@/lib/pricing";
import type { CellValue, ComparisonGroup } from "./plan-content";

const COLUMNS: readonly Plan[] = ["free", "pro", "business"];

/** Tints the highlighted plan's column without a brand color. */
const PRO_COLUMN = "bg-foreground/[0.025] dark:bg-foreground/[0.035]";

function Cell({ value }: { value: CellValue }) {
  const t = useTranslations("pricing.values");
  if (value === true) {
    return (
      <>
        <Tick aria-hidden className="size-4 text-foreground" strokeWidth={2} />
        <span className="sr-only">{t("included")}</span>
      </>
    );
  }
  if (value === false) {
    return (
      <>
        <Minus aria-hidden className="size-4 text-muted-foreground/50" />
        <span className="sr-only">{t("notIncluded")}</span>
      </>
    );
  }
  return <span className="text-sm text-foreground/90">{value}</span>;
}

/**
 * Every limit side by side: the strip and the left-aligned heading block,
 * then one table ruled by hairlines, rail to rail, with no box around it:
 * a rule between rows, the cells on the quiet zone's padding.
 */
export function ComparisonTable({ groups }: { groups: ComparisonGroup[] }) {
  const t = useTranslations("pricing");
  const sections = useTranslations("sections");
  // "Free" is translated; "Pro" and "Business" stay in English.
  const planName = (plan: Plan) =>
    plan === "free" ? t("plans.free") : PLAN_NAMES[plan];
  return (
    <section aria-labelledby="compare-plans" className="flex w-full flex-col">
      <SectionHeader eyebrow={sections("comparePlans")} align="start">
        <h2 id="compare-plans" className={SECTION_TITLE}>
          {t("comparison.title")}
        </h2>
        <p className={SECTION_LEDE}>{t("comparison.description")}</p>
      </SectionHeader>

      <p
        className={cn(
          RAIL_INSET,
          "px-6 pt-6 text-xs text-muted-foreground md:hidden",
        )}
      >
        {t("comparison.scrollHint")}
      </p>
      {/* Scrolls sideways on narrow screens; the feature column stays put,
          a pixel in from the scroller's edge so its fill leaves the rail
          showing. `relative` keeps the sr-only labels (position: absolute)
          inside the scroller, so they can't widen the page on phones. */}
      <div className={cn(RAIL_INSET, "relative overflow-x-auto pl-px")}>
        <table className="w-full min-w-[600px] border-collapse text-left">
          <caption className="sr-only">{t("comparison.caption")}</caption>
          <thead>
            <tr>
              <th
                className="sticky left-px z-10 bg-background px-6 py-4 text-sm font-medium text-muted-foreground max-md:w-36 md:px-8"
                scope="col"
              >
                {t("comparison.feature")}
              </th>
              {COLUMNS.map((plan) => (
                <th
                  className={cn(
                    "w-[24%] px-6 py-4 text-sm font-semibold md:px-8",
                    plan === "pro" && PRO_COLUMN,
                  )}
                  key={plan}
                  scope="col"
                >
                  {planName(plan)}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.title}>
              <tr className="border-t">
                <th
                  className={cn(
                    FRAME_LABEL,
                    "px-6 pt-6 pb-2 font-normal text-muted-foreground md:px-8",
                  )}
                  colSpan={COLUMNS.length + 1}
                  scope="colgroup"
                >
                  <span className="sticky left-6 md:left-8">{group.title}</span>
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr className="border-t" key={row.feature}>
                  <th
                    className="sticky left-px z-10 bg-background px-6 py-4 align-top font-normal max-md:w-36 md:px-8"
                    scope="row"
                  >
                    <span className="block text-sm">{row.feature}</span>
                    {row.hint && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {row.hint}
                      </span>
                    )}
                  </th>
                  {COLUMNS.map((plan) => (
                    <td
                      className={cn(
                        "px-6 py-4 align-top md:px-8",
                        plan === "pro" && PRO_COLUMN,
                      )}
                      key={plan}
                    >
                      <Cell value={row.values[plan]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}
