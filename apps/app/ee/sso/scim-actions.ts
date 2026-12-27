"use server";

import { revalidatePath } from "next/cache";
import { CONFIRMATION_REQUIRED } from "@/lib/account/confirmation";
import {
  currentSession,
  requireRecentConfirmation,
} from "@/lib/account/confirmation-server";
import { HttpError } from "@/lib/error-response";
import { isFeatureAvailable } from "@/lib/feature-availability";
import type { ScimTokenView } from "@/lib/scim/protocol";
import {
  issueScimToken,
  listScimTokens,
  revokeScimTokens,
} from "@/lib/scim/tokens";
import { getActiveScope } from "@/lib/scope";

export type ScimActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

async function scopeOrFail() {
  const scope = await getActiveScope();
  if (!isFeatureAvailable("sso")) {
    throw new HttpError(
      404,
      "NOT_FOUND",
      "SCIM isn't available on this server.",
    );
  }
  return scope;
}

async function confirmed(): Promise<ScimActionResult<never> | null> {
  const session = await currentSession();
  if (!session) return { ok: false, error: "Sign in to manage SCIM." };
  const needed = await requireRecentConfirmation(session);
  if (needed) {
    return { ok: false, error: CONFIRMATION_REQUIRED };
  }
  return null;
}

export async function loadScimTokensAction(): Promise<
  ScimActionResult<ScimTokenView[]>
> {
  try {
    const scope = await scopeOrFail();
    return { ok: true, data: await listScimTokens(scope) };
  } catch (error) {
    if (error instanceof HttpError) return { ok: false, error: error.message };
    return { ok: false, error: "Couldn't load SCIM tokens." };
  }
}

export async function issueScimTokenAction(): Promise<
  ScimActionResult<{ token: string; view: ScimTokenView }>
> {
  try {
    const blocked = await confirmed();
    if (blocked) return blocked;
    const scope = await scopeOrFail();
    const issued = await issueScimToken(scope);
    revalidatePath("/dashboard", "layout");
    return { ok: true, data: issued };
  } catch (error) {
    if (error instanceof HttpError) return { ok: false, error: error.message };
    return { ok: false, error: "Couldn't create the SCIM token." };
  }
}

export async function revokeScimTokensAction(): Promise<
  ScimActionResult<true>
> {
  try {
    const blocked = await confirmed();
    if (blocked) return blocked;
    const scope = await scopeOrFail();
    await revokeScimTokens(scope);
    revalidatePath("/dashboard", "layout");
    return { ok: true, data: true };
  } catch (error) {
    if (error instanceof HttpError) return { ok: false, error: error.message };
    return { ok: false, error: "Couldn't revoke the SCIM token." };
  }
}
