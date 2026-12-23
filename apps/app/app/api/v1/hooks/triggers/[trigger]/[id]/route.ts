import type { NextRequest } from "next/server";
import { NO_STORE, resolveApiScope } from "@/app/api/v1/codes/_lib/api";
import { withApiUsage } from "@/lib/analytics/usage";
import { withApiQuotaHeaders } from "@/lib/api-quota";
import { HttpError, handleError } from "@/lib/error-response";
import { deleteEndpoint } from "@/lib/events/endpoints";
import { parseWithSchema } from "@/lib/request-guards";
import { hookIdSchema } from "../../../_lib/hooks";
import { isAutomationTrigger } from "../../../_lib/triggers";

type Context = { params: Promise<{ trigger: string; id: string }> };

/** REST Hook unsubscribe for a named trigger. */
const handleDELETE = withApiQuotaHeaders(
  async (req: NextRequest, { params }: Context) => {
    try {
      const scope = await resolveApiScope(req, "write");
      const { trigger, id } = await params;
      if (!isAutomationTrigger(trigger)) {
        throw new HttpError(404, "NOT_FOUND", "Unknown trigger.");
      }
      await deleteEndpoint(scope, parseWithSchema(hookIdSchema, id));
      return new Response(null, { status: 204, headers: NO_STORE });
    } catch (error) {
      return handleError(error, {
        route: "DELETE /api/v1/hooks/triggers/[trigger]/[id]",
      });
    }
  },
);

export const DELETE = withApiUsage("hooks", handleDELETE);
