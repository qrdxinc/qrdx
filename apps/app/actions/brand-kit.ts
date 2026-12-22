"use server";

import { revalidatePath } from "next/cache";
import { loadBrandPolicy } from "@/lib/brand-kit/enforce";
import { parseBrandKit } from "@/lib/brand-kit/rules";
import { saveBrandKit } from "@/lib/brand-kit/store";
import {
  EMPTY_BRAND_POLICY,
  type WorkspaceBrandKit,
  type WorkspaceBrandPolicy,
} from "@/lib/brand-kit/types";
import { isMissingSchemaError } from "@/lib/community/tables";
import { assertCan } from "@/lib/permissions-server";
import { getActiveScope } from "@/lib/scope";
import { logError } from "@/lib/shared";
import { UnauthorizedError } from "@/types/errors";

export type BrandKitActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/** The open workspace's Brand Kit policy. Signed out: the empty policy. */
export async function getWorkspaceBrandPolicy(): Promise<WorkspaceBrandPolicy> {
  try {
    const scope = await getActiveScope();
    return await loadBrandPolicy(scope);
  } catch (error) {
    if (error instanceof UnauthorizedError) return { ...EMPTY_BRAND_POLICY };
    logError(error as Error, { action: "getWorkspaceBrandPolicy" });
    return { ...EMPTY_BRAND_POLICY };
  }
}

/** Owners and admins save the workspace Brand Kit. */
export async function saveWorkspaceBrandKit(
  input: unknown,
): Promise<BrandKitActionResult<WorkspaceBrandKit>> {
  try {
    const scope = await getActiveScope();
    assertCan(scope, "brandKit.manage");
    const kit = parseBrandKit(input);
    const saved = await saveBrandKit(scope.organizationId, scope.userId, kit);
    revalidatePath("/dashboard", "layout");
    return { ok: true, data: saved };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { ok: false, error: "Sign in to save the Brand Kit." };
    }
    if (isMissingSchemaError(error)) {
      return {
        ok: false,
        error: "Brand Kits aren't available on this server yet.",
      };
    }
    logError(error as Error, { action: "saveWorkspaceBrandKit" });
    const message =
      error instanceof Error ? error.message : "Couldn't save the Brand Kit.";
    return { ok: false, error: message };
  }
}
