import { auth } from "@repo/auth/server";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  SettingsRow,
  SettingsSection,
} from "@/app/(app)/settings/account/_components/settings-section";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { formatCount } from "@/lib/format-count";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import {
  type InviteDashboard,
  loadInviteDashboard,
} from "@/lib/invites/dashboard";
import { inviteLink } from "@/lib/invites/links";
import { InvitesNotReadyError } from "@/lib/invites/missing-table";
import {
  INVITE_BONUS_CODES,
  INVITE_MAX_INVITER_CODES,
  INVITE_MAX_REWARDED_FRIENDS,
  INVITE_QUALIFY_DAYS,
} from "@/lib/invites/terms";
import { signInPath } from "@/lib/safe-redirect";
import { SettingsHeader } from "../components/settings-header";
import { InviteLinkField } from "./_components/invite-link-field";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("inviteFriends"),
    robots: { index: false, follow: false },
  };
}

const PAGE = "/settings/invite";

function Stat({
  label,
  value,
  words,
}: {
  label: string;
  value: ReactNode;
  /** A value with words in it ("3 of 10"): Funnel Display, not Doto */
  words?: boolean;
}) {
  return (
    // One cell of a strip that shares its hairlines (styles/clean-account-settings.css .qs-stat).
    <div className="qs-stat" data-kind={words ? "words" : undefined}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/**
 * Settings → Invite friends: the person's invite link, how many friends
 * joined and were rewarded, the codes it earned, and the rules in plain
 * words (lib/invites). Counts only: it never says who signed up.
 */
export default async function InviteFriendsPage() {
  if (!isFeatureAvailable("inviteRewards")) notFound();
  const t = await getAppTranslations("app.settings.inviteFriends.page");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(signInPath(PAGE));

  let dashboard: InviteDashboard | null = null;
  try {
    dashboard = await loadInviteDashboard(session.user.id);
  } catch (error) {
    if (!(error instanceof InvitesNotReadyError)) throw error;
  }

  return (
    <div className="qs space-y-6">
      <SettingsHeader
        description={t("description", { count: INVITE_BONUS_CODES })}
        title={t("title")}
      />
      {dashboard ? (
        <LinkSection dashboard={dashboard} />
      ) : (
        <p className="qs-note">{t("notReady")}</p>
      )}
      <Rules />
    </div>
  );
}

async function LinkSection({ dashboard }: { dashboard: InviteDashboard }) {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.settings.inviteFriends.page");
  const atCap = dashboard.rewardedFriends >= INVITE_MAX_REWARDED_FRIENDS;
  return (
    <SettingsSection
      description={t("shareYourLink", { count: INVITE_BONUS_CODES })}
      id="link"
      title={t("yourInviteLink")}
    >
      <SettingsRow description={t("sameVisit")} label={t("link")}>
        <InviteLinkField link={inviteLink(dashboard.code)} />
      </SettingsRow>
      <dl className="qs-stats qs-bleed">
        <Stat
          label={t("friendsJoined")}
          value={formatCount(dashboard.joined, locale)}
        />
        <Stat
          label={t("friendsRewarded")}
          value={t("rewardedOfMax", {
            rewarded: dashboard.rewardedFriends,
            max: INVITE_MAX_REWARDED_FRIENDS,
          })}
          words
        />
        <Stat
          label={t("extraCodes")}
          value={formatCount(dashboard.bonusCodes, locale)}
        />
      </dl>
      {(dashboard.waiting > 0 || atCap || dashboard.rewardedAsFriend) && (
        <div className="text-muted-foreground space-y-1.5 py-4 text-sm text-pretty">
          {dashboard.waiting > 0 && (
            <p>
              {t("waiting", {
                waiting: dashboard.waiting,
                days: INVITE_QUALIFY_DAYS,
              })}
            </p>
          )}
          {atCap && (
            <p>
              {t("atCap", {
                max: INVITE_MAX_REWARDED_FRIENDS,
                count: INVITE_BONUS_CODES,
              })}
            </p>
          )}
          {dashboard.rewardedAsFriend && (
            <p>{t("youWereInvited", { count: INVITE_BONUS_CODES })}</p>
          )}
        </div>
      )}
    </SettingsSection>
  );
}

async function Rules() {
  const t = await getAppTranslations("app.settings.inviteFriends.page");
  const link = (href: string) => (chunks: ReactNode) => (
    <Link className="text-foreground underline underline-offset-2" href={href}>
      {chunks}
    </Link>
  );
  const rules = [
    t("ruleSignUp"),
    t("ruleFirstCode", {
      count: INVITE_BONUS_CODES,
      days: INVITE_QUALIFY_DAYS,
    }),
    t("ruleCap", {
      max: INVITE_MAX_REWARDED_FRIENDS,
      total: INVITE_MAX_INVITER_CODES,
      count: INVITE_BONUS_CODES,
    }),
    t("ruleNotYourself"),
    t("ruleAllowance"),
    t("rulePrivate"),
  ];
  return (
    <SettingsSection id="rules" title={t("howItWorks")}>
      <div className="space-y-4 py-5 text-sm">
        {/* A small blue square before each rule (.qs-points). */}
        <ul className="qs-points">
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <p className="text-muted-foreground text-pretty">
          {t.rich("ruleEnd", {
            terms: link("/legal/terms-of-service#invite-rewards"),
            help: link("/docs/help/account-and-billing/invite-rewards"),
          })}
        </p>
      </div>
    </SettingsSection>
  );
}
