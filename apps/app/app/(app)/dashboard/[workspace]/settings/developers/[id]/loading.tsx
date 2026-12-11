import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { OAuthAppDetailView } from "@/app/(app)/settings/developers/_components/app-detail-view";
import { baseUrl } from "@/lib/metadata";
import { isStorageConfigured } from "@/lib/storage/r2";
import { SAMPLE_APP } from "../_lib/loading-samples";

/**
 * One OAuth app's skeleton: the page's own view (OAuthAppDetailView, as
 * page.tsx renders it) from the docs' workspace's app, as its owner sees
 * it, drawn as bars.
 */
export default function OAuthAppLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <OAuthAppDetailView
        app={SAMPLE_APP}
        base="/dashboard/sample/settings/developers"
        canManage
        origin={baseUrl.origin}
        storageEnabled={isStorageConfigured}
      />
    </LoadingRegion>
  );
}
