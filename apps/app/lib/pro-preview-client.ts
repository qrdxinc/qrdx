// The browser side of the Pro preview (lib/pro-preview.ts): what
// POST /api/pro-preview answers, and the call. Plain fetch, no server
// actions, so any page on this origin can offer it. Client-safe.

import type { KnownCheckoutSurface } from "@/lib/checkout-surface";

/** Why a preview can't start for this person (lib/pro-preview.ts). */
export type ProPreviewRefusal = "ALREADY_USED" | "NOT_ELIGIBLE" | "UNAVAILABLE";

/** What startProPreview in lib/pro-preview.ts returns. */
export type StartProPreviewResult =
  | { ok: true; endsAt: string }
  | { ok: false; code: ProPreviewRefusal; error: string };

/** Every answer of POST /api/pro-preview (app/api/pro-preview/route.ts). */
export type ProPreviewResponse =
  | StartProPreviewResult
  | {
      ok: false;
      code: "SIGN_IN" | "FORBIDDEN" | "INVALID" | "RATE_LIMITED" | "FAILED";
      error: string;
    };

export type ProPreviewErrorCode = Extract<
  ProPreviewResponse,
  { ok: false }
>["code"];

export const PRO_PREVIEW_ROUTE = "/api/pro-preview";

const isResponse = (value: unknown): value is ProPreviewResponse => {
  if (typeof value !== "object" || value === null) return false;
  const answer = value as Record<string, unknown>;
  return answer.ok === true
    ? typeof answer.endsAt === "string"
    : answer.ok === false && typeof answer.code === "string";
};

/**
 * Starts the signed-in person's Pro preview from `source` (the button or
 * page). A network failure or an answer that isn't one (a proxy's error
 * page) comes back as FAILED.
 */
export async function requestProPreview(
  source: KnownCheckoutSurface,
): Promise<ProPreviewResponse> {
  try {
    const response = await fetch(PRO_PREVIEW_ROUTE, {
      method: "POST",
      body: JSON.stringify({ source }),
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
    const body: unknown = await response.json().catch(() => null);
    if (isResponse(body)) return body;
  } catch {
    // Offline or the request was cut off: FAILED below.
  }
  return { ok: false, code: "FAILED", error: "The Pro preview didn't start." };
}

/** The words for a refusal (nav.proPreview.errors). */
export function proPreviewErrorKey(
  code: ProPreviewErrorCode,
):
  | "alreadyUsed"
  | "notEligible"
  | "unavailable"
  | "signIn"
  | "rateLimited"
  | "failed" {
  switch (code) {
    case "ALREADY_USED":
      return "alreadyUsed";
    case "NOT_ELIGIBLE":
      return "notEligible";
    case "UNAVAILABLE":
      return "unavailable";
    case "SIGN_IN":
      return "signIn";
    case "RATE_LIMITED":
      return "rateLimited";
    default:
      return "failed";
  }
}
