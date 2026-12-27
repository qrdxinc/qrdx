import "server-only";

import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { baseUrl } from "@/lib/metadata";
import { getOwnerPlanForOrganization, getPlanLimits } from "@/lib/plans";
import { scimError } from "./protocol";
import { organizationForScimToken } from "./tokens";

const limiter = createRateLimiter({
  prefix: "qrdx:scim",
  limiter: slidingWindow(120, "60 s"),
});

export const scimBaseUrl = () => `${baseUrl.origin}/api/scim/v2`;

function bearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1] ?? null;
}

export async function requireScimWorkspace(
  request: Request,
): Promise<{ organizationId: string } | Response> {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limited = await limiter.limit(ip);
  if (!limited.success) {
    return scimError(429, "Too many requests.");
  }
  if (!isFeatureAvailable("sso")) {
    return scimError(404, "SCIM isn't available on this server.");
  }
  const token = bearer(request);
  if (!token) return scimError(401, "Send a SCIM bearer token.");
  const organizationId = await organizationForScimToken(token);
  if (!organizationId) return scimError(401, "That SCIM token isn't valid.");
  const plan = await getOwnerPlanForOrganization(organizationId);
  if (!getPlanLimits(plan).sso) {
    return scimError(403, "SCIM needs a Business workspace with SSO.");
  }
  return { organizationId };
}

export async function readScimBody(
  request: Request,
): Promise<Record<string, unknown> | Response> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > 64 * 1024) {
    return scimError(413, "The request body is too large.");
  }
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return scimError(400, "Send a JSON object.", "invalidSyntax");
    }
    return body as Record<string, unknown>;
  } catch {
    return scimError(400, "Send a JSON object.", "invalidSyntax");
  }
}
