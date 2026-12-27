import { requireScimWorkspace, scimBaseUrl } from "@/lib/scim/http";
import { scimError } from "@/lib/scim/protocol";
import { ScimFailure } from "@/lib/scim/users";

export async function withScim(
  request: Request,
  run: (organizationId: string, base: string) => Promise<Response>,
): Promise<Response> {
  try {
    const auth = await requireScimWorkspace(request);
    if (auth instanceof Response) return auth;
    return await run(auth.organizationId, scimBaseUrl());
  } catch (error) {
    if (error instanceof ScimFailure) {
      return scimError(error.status, error.message, error.scimType);
    }
    console.error(
      JSON.stringify({
        event: "scim.failed",
        error: error instanceof Error ? error.message.slice(0, 200) : "unknown",
      }),
    );
    return scimError(500, "Something went wrong.");
  }
}
