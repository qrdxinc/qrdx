import type { NextRequest } from "next/server";
import {
  assertJson,
  NO_STORE,
  resolveApiScope,
} from "@/app/api/v1/codes/_lib/api";
import { confirmationNeededFor } from "@/lib/account/confirmation-scope";
import { withApiUsage } from "@/lib/analytics/usage";
import { withApiQuotaHeaders } from "@/lib/api-quota";
import { HttpError, handleError } from "@/lib/error-response";
import { createEndpoint } from "@/lib/events/endpoints";
import { parseWithSchema, readJsonBody } from "@/lib/request-guards";
import {
  recentSamples,
  serializeHook,
  subscribeSchema,
} from "../../_lib/hooks";
import { eventForTrigger, isAutomationTrigger } from "../../_lib/triggers";

type Context = { params: Promise<{ trigger: string }> };

const MAX_BODY_BYTES = 16 * 1024;

async function triggerName({ params }: Context): Promise<string> {
  const { trigger } = await params;
  if (!isAutomationTrigger(trigger)) {
    throw new HttpError(
      404,
      "NOT_FOUND",
      "Unknown trigger. Use new_scan, new_form_response or scan_milestone.",
    );
  }
  return trigger;
}

/** Zapier perform list: sample payloads for this trigger. */
const handleGET = withApiQuotaHeaders(
  async (req: NextRequest, context: Context) => {
    try {
      const scope = await resolveApiScope(req, "read");
      const trigger = await triggerName(context);
      if (!isAutomationTrigger(trigger)) {
        throw new HttpError(404, "NOT_FOUND", "Unknown trigger.");
      }
      return Response.json(
        await recentSamples(scope, eventForTrigger(trigger)),
        { headers: NO_STORE },
      );
    } catch (error) {
      return handleError(error, {
        route: "GET /api/v1/hooks/triggers/[trigger]",
      });
    }
  },
);

/** REST Hook subscribe for one named trigger. */
const handlePOST = withApiQuotaHeaders(
  async (req: NextRequest, context: Context) => {
    try {
      const scope = await resolveApiScope(req, "write");
      assertJson(req);
      if (!req.headers.get("authorization")?.startsWith("Bearer ")) {
        if (await confirmationNeededFor(scope)) {
          throw new HttpError(
            403,
            "CONFIRMATION_REQUIRED",
            "Confirm it's you first, then try again.",
          );
        }
      }
      const trigger = await triggerName(context);
      if (!isAutomationTrigger(trigger)) {
        throw new HttpError(404, "NOT_FOUND", "Unknown trigger.");
      }
      const raw = (await readJsonBody(req, MAX_BODY_BYTES)) as Record<
        string,
        unknown
      >;
      const body = parseWithSchema(subscribeSchema, {
        ...raw,
        event: eventForTrigger(trigger),
      });
      const { endpoint, secret } = await createEndpoint(scope, {
        url: body.url,
        events: [eventForTrigger(trigger)],
      });
      return Response.json(
        { ...serializeHook(endpoint), secret },
        { status: 201, headers: NO_STORE },
      );
    } catch (error) {
      return handleError(error, {
        route: "POST /api/v1/hooks/triggers/[trigger]",
      });
    }
  },
);

export const GET = withApiUsage("hooks", handleGET);
export const POST = withApiUsage("hooks", handlePOST);
