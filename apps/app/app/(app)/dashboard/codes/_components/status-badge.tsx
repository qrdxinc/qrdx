import { SUPPORT_EMAIL } from "@repo/config";
import { useTranslations } from "next-intl";
import type { QrCodeStatus } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import type { EndedState } from "@/lib/redirect/lifecycle";

/** A status in the app's clean look (styles/clean-app.css .qa-status): a small square and the word. */
function Mark({
  tone,
  title,
  children,
}: {
  tone: "ok" | "warn" | "bad" | "blue" | "dim";
  title?: string;
  children: string;
}) {
  return (
    <span className="qa-status" data-tone={tone} title={title}>
      {children}
    </span>
  );
}

/**
 * A code's state in a word or two, each a small square and the word. An active code can be several things at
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
      <Mark title={t("heldTitle", { email: SUPPORT_EMAIL })} tone="warn">
        {t("held")}
      </Mark>
    );
  }
  if (status !== "active") {
    return (
      <Mark
        title={
          status === "disabled" ? t("turnedOffByQrdxModeration") : undefined
        }
        tone={status === "disabled" ? "bad" : "dim"}
      >
        {t(status)}
      </Mark>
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
  if (states.length === 0) return <Mark tone="ok">{t("active")}</Mark>;
  return (
    <>
      {states.map((state) => (
        <Mark
          key={state.key}
          title={state.title}
          tone={state.key === "frozen" ? "blue" : "warn"}
        >
          {t(state.key)}
        </Mark>
      ))}
    </>
  );
}
