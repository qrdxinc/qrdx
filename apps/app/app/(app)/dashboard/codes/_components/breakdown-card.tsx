import { use } from "react";
import type { BreakdownMark as Mark } from "@/app/(app)/dashboard/codes/_lib/breakdown-marks";
import { PageSection } from "@/components/app-shell/page-section";
import { getAppLocale } from "@/lib/i18n/app-locale";
import { BreakdownMark } from "./breakdown-mark";
import { formatNumber } from "./format";

export interface BreakdownItem {
  label: string;
  count: number;
  /** The flag, brand mark or icon before the label (_lib/breakdown-marks.ts) */
  mark?: Mark;
}

/** Top-N list with proportional bars (share of all scans in the range): a small labelled section, no box. */
export function BreakdownCard({
  title,
  items,
  total,
  empty = "No scans in this period",
}: {
  title: string;
  items: BreakdownItem[];
  total: number;
  empty?: string;
}) {
  const locale = use(getAppLocale());
  return (
    <PageSection size="sm" title={title}>
      <div>
        {items.length === 0 ? (
          <p className="text-muted-foreground py-4 text-center text-sm">
            {empty}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {items.map((item, index) => {
              const share = total > 0 ? (item.count / total) * 100 : 0;
              return (
                <li
                  className="relative flex items-center justify-between gap-3 overflow-hidden rounded-md px-2 py-1 text-sm"
                  key={`${item.label}-${index}`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 inset-s-0 rounded-md bg-foreground/[0.07]"
                    style={{ width: `${share}%` }}
                  />
                  <span className="relative flex min-w-0 items-center gap-2">
                    {item.mark && (
                      <span
                        aria-hidden="true"
                        className="text-foreground/80 flex size-4 shrink-0 items-center justify-center"
                      >
                        <BreakdownMark mark={item.mark} />
                      </span>
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="text-muted-foreground relative shrink-0 tabular-nums">
                    {formatNumber(item.count, locale)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PageSection>
  );
}
