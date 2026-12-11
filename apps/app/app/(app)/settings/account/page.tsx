import { auth } from "@repo/auth/server";
import { SESSION_MAX_MS } from "@repo/auth/session-lifetime";
import { database as db, session as sessionTable } from "@repo/database";
import { and, desc, eq, gt } from "drizzle-orm";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { CONFIRM_RETURN_PARAM } from "@/lib/account/confirmation";
import { planAccountDeletion } from "@/lib/account/deletion";
import { loadDeletionFacts } from "@/lib/account/deletion-server";
import { describeDeletionPlan } from "@/lib/account/deletion-summary";
import { configuredSocialProviders } from "@/lib/account/linked-sign-ins-server";
import {
  deviceWords,
  sessionWords,
  toSessionViews,
} from "@/lib/account/sessions";
import {
  isSocialProvider,
  type LinkedAccount,
  linkableProviders,
  toSignInMethods,
  unlinkBlockMessages,
} from "@/lib/account/sign-in-methods";
import { getSignInOptions } from "@/lib/auth/sign-in-options-server";
import { getMyCommunityProfile } from "@/lib/community/profiles";
import { CommunityUnavailableError } from "@/lib/community/store";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { emailIntl } from "@/lib/i18n/email";
import { signInPath } from "@/lib/safe-redirect";
import { scanGeo } from "@/lib/scans";
import { isStorageConfigured } from "@/lib/storage/r2";
import { SettingsHeader } from "../components/settings-header";
import { AccountToc } from "./_components/account-toc";
import { CommunityProfileSection } from "./_components/community-profile-section";
import { DangerZoneSection } from "./_components/danger-zone-section";
import { DataExportSection } from "./_components/data-export-section";
import { ProfileSection } from "./_components/profile-section";
import { SessionsSection } from "./_components/sessions-section";
import {
  type LinkOutcome,
  SignInMethodsSection,
} from "./_components/sign-in-methods-section";
import { TwoFactorSection } from "./_components/two-factor-section";
import { WorkspaceTwoFactorNotice } from "./_components/workspace-two-factor-notice";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("profileAndSecurity"),
    robots: { index: false, follow: false },
  };
}

/** "Nov 5, 2026" in the page's language, like Sessions' dates. */
const dateFormatter = (locale: string) => {
  const format = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  return (date: Date) => format.format(date);
};

// Sessions listed at most (newest first); older ones still end on expiry.
const SESSION_LIMIT = 50;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Back from Better Auth's link flow: ?linked=<provider> or ?error=<code>.
 * An error after signing in again to confirm it's you (?confirm=…) belongs
 * to the "Confirm it's you" dialog instead.
 */
function linkOutcome(params: Record<string, string | string[] | undefined>) {
  if (first(params[CONFIRM_RETURN_PARAM])) return null;
  const linked = first(params.linked);
  const error = first(params.error);
  if (error) {
    return { kind: "error", code: error.slice(0, 64) } satisfies LinkOutcome;
  }
  if (linked && isSocialProvider(linked)) {
    return { kind: "linked", provider: linked } satisfies LinkOutcome;
  }
  return null;
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getAppTranslations("app.settings.account.page");
  const locale = await getAppLocale();
  const formatDate = dateFormatter(locale);
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) redirect(signInPath("/settings/account"));

  const userId: string = session.user.id;
  const now = new Date();
  // Better Auth's listSessions needs a session younger than a day, which
  // would hide this list from most people; the rows are read directly.
  const [accounts, sessionRows, facts, params, communityProfile] =
    await Promise.all([
      auth.api.listUserAccounts({ headers: requestHeaders }) as Promise<
        LinkedAccount[]
      >,
      db
        .select({
          id: sessionTable.id,
          createdAt: sessionTable.createdAt,
          updatedAt: sessionTable.updatedAt,
          expiresAt: sessionTable.expiresAt,
          ipAddress: sessionTable.ipAddress,
          userAgent: sessionTable.userAgent,
        })
        .from(sessionTable)
        .where(
          and(
            eq(sessionTable.userId, userId),
            gt(sessionTable.expiresAt, now),
            // Past the 30-day cap a session no longer works, whatever its
            // row says (packages/auth/session-lifetime.ts).
            gt(
              sessionTable.createdAt,
              new Date(now.getTime() - SESSION_MAX_MS),
            ),
          ),
        )
        .orderBy(desc(sessionTable.updatedAt))
        .limit(SESSION_LIMIT),
      loadDeletionFacts(userId),
      searchParams,
      getMyCommunityProfile(userId).catch((error: unknown) => {
        if (error instanceof CommunityUnavailableError) return null;
        throw error;
      }),
    ]);

  const sessions = toSessionViews(sessionRows, {
    currentSessionId: session.session.id,
    now,
    currentLocation: scanGeo(requestHeaders as unknown as Headers),
    // In the page's language; the device and place words are the security
    // emails' (emails.security), so both name a device alike.
    words: sessionWords(
      await getAppTranslations("app.settings.account.sessionsSection"),
      deviceWords(await emailIntl(locale)),
    ),
  });
  // "On this page": the sections' own titles, in page order.
  const [
    tProfile,
    tMethods,
    tTwoFactor,
    tSessions,
    tCommunity,
    tData,
    tDanger,
  ] = await Promise.all([
    getAppTranslations("app.settings.account.profileSection"),
    getAppTranslations("app.settings.account.signInMethodsSection"),
    getAppTranslations("app.settings.account.twoFactorSettings"),
    getAppTranslations("app.settings.account.sessionsSection"),
    getAppTranslations("app.settings.account.communityProfileSection"),
    getAppTranslations("app.settings.account.dataExportSection"),
    getAppTranslations("app.settings.account.dangerZoneSection"),
  ]);
  const toc = [
    { id: "profile", title: tProfile("profile") },
    { id: "sign-in", title: tMethods("signInMethods") },
    { id: "two-factor", title: tTwoFactor("twoStepVerification") },
    { id: "sessions", title: tSessions("sessions") },
    // Hidden with its section until the community tables exist.
    ...(communityProfile
      ? [{ id: "community", title: tCommunity("communityProfile") }]
      : []),
    { id: "data", title: tData("yourData") },
    { id: "danger", title: tDanger("dangerZone") },
  ];
  // Changes to the account's security ask "Confirm it's you" first
  // (lib/account/confirmation.ts); one dialog serves the whole page.
  return (
    <ConfirmIdentityProvider>
      <div className="qs" data-toc="">
        <SettingsHeader
          description={t("yourProfileHowYouSign")}
          title={t("profileSecurity")}
        />

        <div className="qs-split">
          <div className="min-w-0 space-y-6">
            <ProfileSection
              profile={{
                name: session.user.name ?? "",
                email: session.user.email,
                emailVerified: Boolean(session.user.emailVerified),
                image: session.user.image ?? null,
                memberSince: formatDate(new Date(session.user.createdAt)),
                canUpload: isStorageConfigured,
                // The running server's answer (this page renders per request):
                // where codes can't reach a new address, the change isn't offered.
                canChangeEmail: getSignInOptions().email,
              }}
            />

            <SignInMethodsSection
              email={session.user.email}
              linkable={linkableProviders(
                accounts,
                configuredSocialProviders(),
              )}
              methods={toSignInMethods(
                accounts,
                formatDate,
                unlinkBlockMessages(
                  await getAppTranslations(
                    "settingsActions.account.unlinkBlocked",
                  ),
                ),
              )}
              outcome={linkOutcome(params)}
            />

            {/* Sent here by a workspace that requires two-step verification:
            just above the section, where its link lands. */}
            <WorkspaceTwoFactorNotice
              next={first(params.next)}
              userId={userId}
            />

            <TwoFactorSection email={session.user.email} userId={userId} />

            <SessionsSection sessions={sessions} />

            {/* Hidden until the community tables exist. */}
            {communityProfile && (
              <CommunityProfileSection profile={communityProfile} />
            )}

            <DataExportSection />

            <DangerZoneSection
              summary={describeDeletionPlan(
                planAccountDeletion(facts),
                await getAppTranslations("app.settings.account.deletion"),
                locale,
              )}
            />
          </div>
          <AccountToc label={t("onThisPage")} sections={toc} />
        </div>
      </div>
    </ConfirmIdentityProvider>
  );
}
