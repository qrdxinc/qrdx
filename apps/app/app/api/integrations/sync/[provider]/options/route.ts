import { z } from "zod";
import { providerReadLimiter } from "@/lib/connected-accounts/server";
import { dataErrorResponse, requireUser } from "@/lib/data-connections/http";
import {
  listKlaviyoLists,
  listMailchimpAudiences,
  listMailchimpMergeFields,
} from "@/lib/data-connections/settings";
import { saidJson } from "@/lib/integrations-api-text";

type RouteContext = { params: Promise<{ provider: string }> };

const audienceSchema = z.string().regex(/^[A-Za-z0-9]{1,32}$/);

/**
 * GET /api/integrations/sync/mailchimp/options — the account's audiences, or
 * with ?audience=<id> that audience's merge fields (for the mapping UI).
 * GET /api/integrations/sync/klaviyo/options — the account's lists.
 */
export async function GET(request: Request, context: RouteContext) {
  const { provider } = await context.params;
  if (provider === "klaviyo") return klaviyoOptions();
  if (provider !== "mailchimp") {
    return await saidJson(404, "NOT_FOUND", "noOptions");
  }
  const user = await requireUser(
    providerReadLimiter,
    "integrations:mailchimp-options",
  );
  if ("response" in user) return user.response;
  const audience = new URL(request.url).searchParams.get("audience");
  try {
    if (audience) {
      const parsed = audienceSchema.safeParse(audience);
      if (!parsed.success) {
        return await saidJson(400, "VALIDATION_ERROR", "pickAudienceAgain");
      }
      return Response.json({
        mergeFields: await listMailchimpMergeFields(user.userId, parsed.data),
      });
    }
    return Response.json({
      audiences: await listMailchimpAudiences(user.userId),
    });
  } catch (error) {
    return dataErrorResponse(error, {
      userId: user.userId,
      provider,
      action: "options",
    });
  }
}

/** Klaviyo's lists for the list picker (no tokens). */
async function klaviyoOptions() {
  const user = await requireUser(
    providerReadLimiter,
    "integrations:klaviyo-options",
  );
  if ("response" in user) return user.response;
  try {
    return Response.json(
      { lists: await listKlaviyoLists(user.userId) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return dataErrorResponse(error, {
      userId: user.userId,
      provider: "klaviyo",
      action: "options",
    });
  }
}
