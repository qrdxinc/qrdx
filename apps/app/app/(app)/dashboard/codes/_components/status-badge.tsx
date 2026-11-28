import { SUPPORT_EMAIL } from "@repo/config";
import { Badge } from "@repo/design-system/components/ui/badge";
import { useTranslations } from "next-intl";
import type { QrCodeStatus } from "@/app/(app)/dashboard/codes/_lib/qr-codes";

const LABELS: Record<QrCodeStatus, string> = {
  active: "Active",
  archived: "Archived",
  disabled: "Disabled",
};

export function StatusBadge({
  status,
  paused = false,
  held = false,
  frozen = false,
}: {
  status: QrCodeStatus;
  /** Shown instead of "Active" for paused codes */
  paused?: boolean;
  /**
   * Off only while a safety check runs (QrCodeView.heldForReview): not a
   * moderation decision, so it never says so.
   */
  held?: boolean;
  /**
   * Frozen over a Free limit (QrCodeView.frozen, lib/freeze): still
   * redirects, but can't be changed and its scans aren't recorded. Shown
   * instead of "Active" (and before "Paused").
   */
  frozen?: boolean;
}) {
  const t = useTranslations("app.dashboard.codes.statusBadge");
  if (held && status === "disabled") {
    return (
      <Badge title={t("heldTitle", { email: SUPPORT_EMAIL })} variant="outline">
        {t("held")}
      </Badge>
    );
  }
  if (frozen && status === "active") {
    return (
      <Badge title={t("frozenTitle")} variant="outline">
        {t("frozen")}
      </Badge>
    );
  }
  if (paused && status === "active") {
    return (
      <Badge title={t("pausedScansGoToThe")} variant="outline">
        {t("paused")}
      </Badge>
    );
  }
  return (
    <Badge
      title={status === "disabled" ? t("turnedOffByQrdxModeration") : undefined}
      variant={
        status === "active"
          ? "secondary"
          : status === "disabled"
            ? "destructive"
            : "outline"
      }
    >
      {LABELS[status]}
    </Badge>
  );
}
