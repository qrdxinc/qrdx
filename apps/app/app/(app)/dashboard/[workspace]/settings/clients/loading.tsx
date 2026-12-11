import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { ClientPortalSettingsSample } from "@/ee/client-portal/settings-page";

/**
 * Client portal's skeleton: the page's own parts from sample data
 * (ClientPortalSettingsSample, beside the page in
 * ee/client-portal/settings-page.tsx), drawn as bars.
 */
export default function ClientPortalLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <ClientPortalSettingsSample />
    </LoadingRegion>
  );
}
