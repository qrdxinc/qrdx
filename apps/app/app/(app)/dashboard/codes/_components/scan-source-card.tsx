import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { use } from "react";
import { PageSection } from "@/components/app-shell/page-section";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import type { ScanSourceCounts } from "@/lib/scans";
import { formatNumber } from "./format";

// QR in the primary colour, NFC in a quiet grey: with no NFC taps yet the
// bar is all primary, which reads as "all QR", not as something unloaded.
const SEGMENTS = [
  { key: "qr", swatch: "bg-primary" },
  { key: "nfc", swatch: "bg-foreground/25" },
] as const;

const percent = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 100) : 0;

/**
 * QR scans next to NFC taps for a range: one slim split bar (6px, rounded)
 * and the two counts (lib/nfc/links.ts), as a labelled section with no box.
 * A side at 0% leaves the bar full in the other's colour. `action` sits in
 * the label row (a link to set up NFC).
 */
export function ScanSourceCard({
  sources,
  description,
  action,
  className,
}: {
  sources: ScanSourceCounts;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.codes.scanSourceCard"));
  const total = sources.qr + sources.nfc;
  return (
    <PageSection
      action={action}
      className={className}
      description={description}
      size="sm"
      title={t("qrScansAndNfcTaps")}
    >
      <div className="space-y-3">
        <div
          aria-label={t("qrQrScansNfcNfc", {
            qr: formatNumber(sources.qr, locale),
            nfc: formatNumber(sources.nfc, locale),
          })}
          className="bg-muted flex h-1.5 gap-0.5 overflow-hidden rounded-full"
          role="img"
        >
          {total > 0 &&
            SEGMENTS.map(({ key, swatch }) =>
              sources[key] > 0 ? (
                <span
                  className={cn("h-full rounded-full", swatch)}
                  data-source={key}
                  key={key}
                  style={{ width: `${(sources[key] / total) * 100}%` }}
                />
              ) : null,
            )}
        </div>
        <dl className="grid grid-cols-2 gap-3">
          {SEGMENTS.map(({ key, swatch }) => (
            <div className="min-w-0 space-y-0.5" key={key}>
              <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <span
                  aria-hidden="true"
                  className={cn("size-2 shrink-0 rounded-full", swatch)}
                />
                {t(`sources.${key}`)}
              </dt>
              <dd className="flex items-baseline gap-1.5">
                <span className="text-lg font-semibold tabular-nums">
                  {formatNumber(sources[key], locale)}
                </span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {percent(sources[key], total)}%
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </PageSection>
  );
}
