import { hasAdminRole } from "@repo/auth/admin";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  RecordBody,
  RecordHead,
  SideBlock,
  Status,
} from "../../_components/figures";
import { Panel } from "../../_components/panel";
import {
  UserAccessActions,
  UserHeadActions,
  UserRemovalActions,
} from "../../_components/user-actions";
import { formatAgo, formatDate, formatDateTime } from "../../_lib/format";
import { requireAdmin } from "../../_lib/guard";
import { adminMetadata } from "../../_lib/metadata";
import { loadProfile, type UserProfile } from "../../_lib/user-360";
import {
  parseUserTab,
  USER_TABS,
  type UserTab,
  userTabHref,
} from "../../_lib/user-tabs";
import {
  AbuseSection,
  AiUsageSection,
  AuditSection,
  BillingSection,
  CodesSection,
  ImportsSection,
  IntegrationsSection,
  LibrarySection,
  OAuthSection,
  PagesSection,
  ScansSection,
  SessionsSection,
  SignInSection,
  TeamsSection,
  WebhooksSection,
} from "./sections";

export const generateMetadata = adminMetadata("Admin · User");

/**
 * User 360: everything support needs about one account. The head names
 * them; the side column holds the facts and the actions that change or
 * take away their access; the rest is in four tabs (?tab=), and only the
 * open tab's panels render. The profile is read before anything renders,
 * so an unknown id is a 404 (no loading.tsx above this page: it would
 * stream a 200 first); every panel then streams and fails on its own.
 * Actions confirm, need a reason and land in the audit log.
 */
export default async function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const { userId } = await params;
  const profile = await loadProfile(userId);
  if (!profile) notFound();
  const tab = parseUserTab((await searchParams).tab);

  const { user } = profile;
  const email = user.email;
  const isSelf = user.id === admin.id;

  return (
    <div>
      <RecordHead
        actions={<UserHeadActions email={email} userId={user.id} />}
        backHref="/admin/users"
        backLabel="All users"
        marks={
          <>
            <span className="qad-id">{user.id}</span>
            {hasAdminRole(user.role) && <Status tone="blue">admin</Status>}
            <Status tone={user.emailVerified ? "ok" : "warn"}>
              {user.emailVerified ? "email verified" : "email not verified"}
            </Status>
            {user.banned && <Status tone="bad">banned</Status>}
            {isSelf && <Status>you</Status>}
          </>
        }
        meta={
          <>
            {email}
            {user.banned && (
              <span className="block">
                <span className="font-medium">Banned:</span>{" "}
                {user.banReason ?? "—"} ·{" "}
                {user.banExpires
                  ? `lifts ${formatDateTime(user.banExpires)}`
                  : "no end date"}
              </span>
            )}
          </>
        }
        title={user.name || email}
      />

      <RecordBody
        side={
          <>
            <SideBlock title="Account">
              <dl className="qad-facts">
                <div>
                  <dt>Joined</dt>
                  <dd>{formatDate(user.createdAt)}</dd>
                </div>
                <div>
                  <dt>Last active</dt>
                  <dd>{formatAgo(profile.lastActiveAt)}</dd>
                </div>
                <div>
                  <dt>Live sessions</dt>
                  <dd>{String(profile.liveSessions)}</dd>
                </div>
              </dl>
            </SideBlock>
            <SideBlock title="Access">
              <div className="qad-side-acts">
                <UserAccessActions
                  email={email}
                  emailVerified={user.emailVerified}
                  isSelf={isSelf}
                  role={user.role}
                  userId={user.id}
                />
              </div>
            </SideBlock>
            <SideBlock title="Ban or delete">
              <div className="qad-side-acts">
                <UserRemovalActions
                  banned={Boolean(user.banned)}
                  email={email}
                  isSelf={isSelf}
                  userId={user.id}
                />
              </div>
            </SideBlock>
          </>
        }
      >
        <div>
          <nav aria-label="About this user" className="qad-tabs">
            {USER_TABS.map((item) => (
              <Link
                aria-current={item.id === tab ? "page" : undefined}
                href={userTabHref(user.id, item.id)}
                key={item.id}
                scroll={false}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <TabPanels
            email={email}
            profile={profile}
            tab={tab}
            userId={userId}
          />
        </div>
      </RecordBody>
    </div>
  );
}

/** The open tab's panels, two across from 1024 px; each streams and fails on its own. */
function TabPanels({
  tab,
  userId,
  email,
  profile,
}: {
  tab: UserTab;
  userId: string;
  email: string;
  profile: UserProfile;
}) {
  const grid = "grid gap-10 lg:grid-cols-2";
  if (tab === "codes") {
    return (
      <div className={grid}>
        <Panel className="lg:col-span-2" id="codes" title="Dynamic codes">
          <CodesSection userId={userId} />
        </Panel>
        <Panel description="Across all their codes" id="scans" title="Scans">
          <ScansSection userId={userId} />
        </Panel>
        <Panel id="pages" title="Hosted pages and forms">
          <PagesSection userId={userId} />
        </Panel>
        <Panel
          className="lg:col-span-2"
          id="library"
          title="Themes, folders and files"
        >
          <LibrarySection userId={userId} />
        </Panel>
      </div>
    );
  }
  if (tab === "connections") {
    return (
      <div className={grid}>
        <Panel
          description="Tokens are never shown"
          id="integrations"
          title="Integrations"
        >
          <IntegrationsSection userId={userId} />
        </Panel>
        <Panel id="oauth" title="OAuth apps">
          <OAuthSection userId={userId} />
        </Panel>
        <Panel className="lg:col-span-2" id="webhooks" title="Webhooks">
          <WebhooksSection userId={userId} />
        </Panel>
        <Panel id="imports" title="Imports">
          <ImportsSection userId={userId} />
        </Panel>
      </div>
    );
  }
  if (tab === "activity") {
    return (
      <div className={grid}>
        <Panel
          className="lg:col-span-2"
          description="Admin actions on this account and what they own"
          id="audit"
          title="Audit trail"
        >
          <AuditSection userId={userId} />
        </Panel>
        <Panel id="abuse" title="Abuse reports">
          <AbuseSection email={email} userId={userId} />
        </Panel>
        <Panel id="ai" title="AI usage">
          <AiUsageSection userId={userId} />
        </Panel>
      </div>
    );
  }
  return (
    <div className={grid}>
      <Panel
        description="How they sign in"
        id="sign-in"
        title="Sign-in methods"
      >
        <SignInSection profile={profile} />
      </Panel>
      <Panel id="billing" title="Plan and billing">
        <BillingSection userId={userId} />
      </Panel>
      <Panel id="teams" title="Teams">
        <TeamsSection email={email} userId={userId} />
      </Panel>
      <Panel id="sessions" title="Active sessions">
        <SessionsSection userId={userId} />
      </Panel>
    </div>
  );
}
