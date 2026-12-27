import { SCIM_CONTENT_TYPE, scimJson } from "@/lib/scim/protocol";
import { withScim } from "../_lib/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withScim(request, async () =>
    scimJson({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig"],
      documentationUri: "https://qrdx.dev/docs/help/teams/scim",
      patch: { supported: true },
      bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 },
      filter: { supported: true, maxResults: 100 },
      changePassword: { supported: false },
      sort: { supported: false },
      etag: { supported: false },
      authenticationSchemes: [
        {
          type: "oauthbearertoken",
          name: "OAuth Bearer Token",
          description: "A workspace SCIM token from Settings → Single sign-on.",
          specUri: "https://www.rfc-editor.org/info/rfc6750",
          primary: true,
        },
      ],
      meta: {
        resourceType: "ServiceProviderConfig",
        location: "/api/scim/v2/ServiceProviderConfig",
      },
    }),
  );
}

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: { Allow: "GET", "Content-Type": SCIM_CONTENT_TYPE },
  });
}
