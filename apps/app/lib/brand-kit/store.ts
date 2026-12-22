import "server-only";

import { database as db, workspaceBrandKit } from "@repo/database";
import { eq } from "drizzle-orm";
import { isMissingSchemaError } from "@/lib/community/tables";
import { logError } from "@/lib/shared";
import { parseBrandKit } from "./rules";
import { EMPTY_BRAND_KIT, type WorkspaceBrandKit } from "./types";

let missingLogged = false;

function noteMissing(error: unknown): void {
  if (missingLogged) return;
  missingLogged = true;
  logError(error as Error, {
    action: "workspace-brand-kit",
    hint: "The workspace_brand_kit table doesn't exist yet: update the database schema",
  });
}

/** The workspace kit, or the empty kit when none is saved or the table is missing. */
export async function loadBrandKit(
  organizationId: string,
): Promise<WorkspaceBrandKit> {
  if (!organizationId) return { ...EMPTY_BRAND_KIT };
  try {
    const [row] = await db
      .select({
        colors: workspaceBrandKit.colors,
        logos: workspaceBrandKit.logos,
        fonts: workspaceBrandKit.fonts,
        frames: workspaceBrandKit.frames,
        defaultFrame: workspaceBrandKit.defaultFrame,
        lockDesign: workspaceBrandKit.lockDesign,
        minScanScore: workspaceBrandKit.minScanScore,
        scanScoreMode: workspaceBrandKit.scanScoreMode,
      })
      .from(workspaceBrandKit)
      .where(eq(workspaceBrandKit.organizationId, organizationId))
      .limit(1);
    if (!row) return { ...EMPTY_BRAND_KIT };
    return parseBrandKit(row);
  } catch (error) {
    if (isMissingSchemaError(error)) {
      noteMissing(error);
      return { ...EMPTY_BRAND_KIT };
    }
    throw error;
  }
}

/** Inserts or replaces the workspace kit. Throws if the table is missing. */
export async function saveBrandKit(
  organizationId: string,
  userId: string,
  kit: WorkspaceBrandKit,
): Promise<WorkspaceBrandKit> {
  if (!organizationId || !userId) {
    throw new Error("A workspace and a user are required to save a Brand Kit.");
  }
  const parsed = parseBrandKit(kit);
  const now = new Date();
  const values = {
    colors: parsed.colors,
    logos: parsed.logos,
    fonts: parsed.fonts,
    frames: parsed.frames,
    defaultFrame: parsed.defaultFrame,
    lockDesign: parsed.lockDesign,
    minScanScore: parsed.minScanScore,
    scanScoreMode: parsed.scanScoreMode,
    updatedBy: userId,
    updatedAt: now,
  };
  const [existing] = await db
    .select({ id: workspaceBrandKit.id })
    .from(workspaceBrandKit)
    .where(eq(workspaceBrandKit.organizationId, organizationId))
    .limit(1);
  if (existing) {
    await db
      .update(workspaceBrandKit)
      .set(values)
      .where(eq(workspaceBrandKit.id, existing.id));
    return parsed;
  }
  const { default: cuid } = await import("cuid");
  await db.insert(workspaceBrandKit).values({
    id: cuid(),
    organizationId,
    createdAt: now,
    ...values,
  });
  return parsed;
}
