import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { DevelopersView } from "@/app/(app)/settings/developers/_components/developers-view";
import { apiBaseFor } from "@/lib/api-keys/shared";
import { baseUrl } from "@/lib/metadata";
import { PLAN_LIMITS } from "@/lib/plans";
import { SAMPLE_WORKSPACE } from "../../_components/loading-samples";
import { SAMPLE_APP, SAMPLE_KEYS } from "../_lib/loading-samples";

/**
 * API keys & apps' skeleton: the page's own view (DevelopersView, as
 * page.tsx renders it) from the docs' workspace on Pro, drawn as bars: two
 * keys and one OAuth app. The Slack accounts section isn't drawn: only
 * owners and admins of a server with the Slack bot have it. It sits in the
 * (list) route group with the page so it wraps the list alone: a new app
 * and one app each have their own.
 */
export default function DevelopersLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <DevelopersView
        apiBase={apiBaseFor(baseUrl.origin)}
        base="/dashboard/sample/settings/developers"
        keys={{ available: true, keys: SAMPLE_KEYS }}
        openCreate={false}
        overview={{
          plan: "pro",
          limit: PLAN_LIMITS.pro.oauthApps,
          canManage: true,
          workspaceName: SAMPLE_WORKSPACE.name,
          isTeam: true,
          apps: [SAMPLE_APP],
        }}
        slackLinks={null}
      />
    </LoadingRegion>
  );
}
