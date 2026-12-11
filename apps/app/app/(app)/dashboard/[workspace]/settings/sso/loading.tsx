import { newSsoProviderId, ssoServiceProviderUrls } from "@repo/auth/sso-rules";
import { Button } from "@repo/design-system/components/ui/button";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import {
  SettingsStack,
  SettingsTag,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { SsoManager } from "@/ee/sso/sso-manager";
import { baseUrl } from "@/lib/metadata";
import { PLAN_NAMES } from "@/lib/pricing";

/**
 * Single sign-on's skeleton: the page's own parts (ee/sso/settings-page.tsx)
 * as an owner on Business sees them before SSO is set up, drawn as bars:
 * the header, then the set-up form (SsoManager). The licence and plan
 * notices aren't drawn: most visits don't have them.
 */
export default function SsoLoading() {
  const providerId = newSsoProviderId();
  return (
    <LoadingRegion className="space-y-0">
      <SettingsHeader
        description="Let people sign in with your company's identity provider, over OIDC or SAML."
        title="Single sign-on"
      >
        <SettingsTag tone="blue">{PLAN_NAMES.business}</SettingsTag>
        <Button className="max-sm:h-10" size="sm" variant="outline">
          Docs
        </Button>
      </SettingsHeader>
      <SettingsStack>
        <SsoManager
          overview={{
            plan: "business",
            licensed: true,
            allowed: true,
            canManage: true,
            joinRole: "member",
            connection: null,
            requirement: { on: false, blocked: null },
            draft: {
              providerId,
              urls: ssoServiceProviderUrls(baseUrl.origin, providerId),
            },
          }}
        />
      </SettingsStack>
    </LoadingRegion>
  );
}
