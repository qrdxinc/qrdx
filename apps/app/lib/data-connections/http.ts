import "server-only";

import { isIntegrationApiError } from "@repo/integrations";
import type { RateLimiter } from "@repo/rate-limit";
import { NextResponse } from "next/server";
import {
  getSessionUserId,
  providerErrorResponse,
} from "@/lib/connected-accounts/server";
import { HttpError } from "@/lib/error-response";
import { apiText, saidJson, sayError } from "@/lib/integrations-api-text";
import { enforceRateLimits } from "@/lib/request-guards";
import { ValidationError } from "@/types/errors";

/**
 * JSON error the pickers and panels show as is (never 401 for provider
 * errors), already in the page's language (lib/integrations-api-text.ts).
 */
function jsonError(
  status: number,
  code: string,
  message: string,
  headers?: Record<string, string>,
) {
  return NextResponse.json({ error: message, code }, { status, headers });
}

/** Signed-in user + rate limit, or a response to return. */
export async function requireUser(
  limiter: RateLimiter,
  key: string,
): Promise<{ userId: string } | { response: Response }> {
  const userId = await getSessionUserId();
  if (!userId)
    return { response: await saidJson(401, "UNAUTHORIZED", "signedOut") };
  try {
    await enforceRateLimits([{ limiter, key: `${key}:${userId}` }]);
  } catch (error) {
    if (error instanceof HttpError) {
      return {
        response: await saidJson(
          429,
          "RATE_LIMITED",
          "rateLimited",
          undefined,
          error.headers,
        ),
      };
    }
    throw error;
  }
  return { userId };
}

/** Maps HttpError / IntegrationApiError / anything else to a safe response. */
export async function dataErrorResponse(
  error: unknown,
  context: { userId: string; provider: string; action: string },
): Promise<Response> {
  if (error instanceof HttpError) {
    return jsonError(
      error.status,
      error.code,
      sayError(await apiText(), error),
      error.headers,
    );
  }
  if (error instanceof ValidationError) {
    // A request the page itself built: nothing the reader can fix in it
    return jsonError(
      400,
      "VALIDATION_ERROR",
      (await apiText())("invalidRequest"),
    );
  }
  if (isIntegrationApiError(error)) {
    return providerErrorResponse(error, context);
  }
  // Message only: never tokens, never personal data.
  console.error(
    JSON.stringify({
      event: "integrations.request_failed",
      provider: context.provider,
      action: context.action,
      error: error instanceof Error ? error.message.slice(0, 200) : "unknown",
    }),
  );
  return jsonError(500, "INTERNAL", (await apiText())("unknown"));
}
