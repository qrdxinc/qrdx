import { SUPPORT_EMAIL } from "@repo/config";
import { Badge } from "@repo/design-system/components/ui/badge";
import { useTranslations } from "next-intl";
import type { QrCodeStatus } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import type { EndedState } from "@/lib/redirect/lifecycle";

const LABELS: Record<QrCodeStatus, string> = {
  active: "Active",
  archived: "Archived",
  disabled: "Disabled",
};

/**
 * A code's state in a word or two. An active code can be several things at
 * once (frozen over a Free limit, paused, expired), and each is said, since
 * each means something different to the person: frozen is about editing,
 * the others about redirecting.
 */
export function StatusBadge({
  status,
  paused = false,
  ended = null,
  held = false,
  frozen = false,
}: {
  status: QrCodeStatus;
  /** Paused by its owner (QrCodeView.paused) */
  paused?: boolean;
  /** Not redirecting because of its options (QrCodeView.ended) */
  ended?: EndedState | null;
  /**
   * Off only while a safety check runs (QrCodeView.heldForReview): not a
   * moderation decision, so it never says so.
   */
  held?: boolean;
  /**
   * Frozen over a Free limit (QrCodeView.frozen, lib/freeze): still
   * redirects, but can't be changed and its scans aren't recorded.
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
  if (status !== "active") {
    return (
      <Badge
        title={
          status === "disabled" ? t("turnedOffByQrdxModeration") : undefined
        }
        variant={status === "disabled" ? "destructive" : "outline"}
      >
        {LABELS[status]}
      </Badge>
    );
  }
  const states: {
    key: "frozen" | "paused" | "expired" | "scanLimit" | "notStarted";
    title: string;
  }[] = [];
  if (frozen) states.push({ key: "frozen", title: t("frozenTitle") });
  if (paused) states.push({ key: "paused", title: t("pausedScansGoToThe") });
  if (ended === "expired") {
    states.push({ key: "expired", title: t("expiredTitle") });
  } else if (ended === "scan-limit") {
    states.push({ key: "scanLimit", title: t("scanLimitTitle") });
  } else if (ended === "not-started") {
    states.push({ key: "notStarted", title: t("notStartedTitle") });
  }
  if (states.length === 0)
    return <Badge variant="secondary">{LABELS.active}</Badge>;
  return (
    <>
      {states.map((state) => (
        <Badge key={state.key} title={state.title} variant="outline">
          {t(state.key)}
        </Badge>
      ))}
    </>
  );
}
