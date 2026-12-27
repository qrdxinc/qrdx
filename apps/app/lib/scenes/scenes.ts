import "server-only";

import { database as db, generatedScene } from "@repo/database";
import { and, desc, eq, lt, or, type SQL } from "drizzle-orm";
import {
  isGeneratedSceneId,
  type SceneSpec,
  sceneSpecSchema,
} from "@/components/scene/generated/spec";
import { isMissingSchemaError } from "@/lib/community/tables";
import { SCENE_LIST_PAGE_SIZE } from "@/lib/scenes/config";
import type { GeneratedSceneView } from "@/lib/scenes/generate-run";

// Reading and deleting generated scenes. The public view is what share links
// and embeds load: a ready scene's spec, name and line, never its prompt,
// workspace, person, scores or cost. Before the table exists every scene is
// "not found".

/** A ready scene stored as JSON, checked again on the way out; null when it no longer parses. */
function storedSpec(raw: unknown): SceneSpec | null {
  const parsed = sceneSpecSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** A ready scene by its public id; null for unknown, pending, failed, refused, rejected or deleted. */
export async function getPublicScene(
  publicId: string,
): Promise<GeneratedSceneView | null> {
  if (!isGeneratedSceneId(publicId)) return null;
  let row: { spec: unknown; createdAt: Date } | undefined;
  try {
    [row] = await db
      .select({
        spec: generatedScene.spec,
        createdAt: generatedScene.createdAt,
      })
      .from(generatedScene)
      .where(
        and(
          eq(generatedScene.publicId, publicId),
          eq(generatedScene.status, "ready"),
        ),
      )
      .limit(1);
  } catch (error) {
    if (isMissingSchemaError(error)) return null;
    throw error;
  }
  const spec = row ? storedSpec(row.spec) : null;
  if (!(row && spec)) return null;
  return {
    id: publicId,
    name: spec.name,
    line: spec.line,
    spec,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface SceneListItem {
  id: string;
  name: string;
  /** The first palette's family, deepest first */
  swatch: [string, string, string];
  createdAt: string;
}

export interface SceneList {
  items: SceneListItem[];
  /** Pass as ?cursor= for the next page; null on the last */
  nextCursor: string | null;
}

interface Cursor {
  createdAt: Date;
  publicId: string;
}

function encodeCursor({ createdAt, publicId }: Cursor): string {
  return Buffer.from(`${createdAt.toISOString()}|${publicId}`).toString(
    "base64url",
  );
}

/** The cursor a page handed out; null when it isn't one (the list starts over). */
export function decodeSceneCursor(raw: string | null): Cursor | null {
  if (!raw || raw.length > 128) return null;
  const [iso, publicId] = Buffer.from(raw, "base64url")
    .toString("utf8")
    .split("|");
  const createdAt = new Date(iso ?? "");
  if (
    Number.isNaN(createdAt.getTime()) ||
    !isGeneratedSceneId(publicId ?? "")
  ) {
    return null;
  }
  return { createdAt, publicId: publicId as string };
}

/** A workspace's ready scenes, newest first, a page at a time. */
export async function listWorkspaceScenes(
  organizationId: string,
  cursorParam: string | null,
): Promise<SceneList> {
  const cursor = decodeSceneCursor(cursorParam);
  const conditions: SQL[] = [
    eq(generatedScene.organizationId, organizationId),
    eq(generatedScene.status, "ready"),
  ];
  if (cursor) {
    conditions.push(
      or(
        lt(generatedScene.createdAt, cursor.createdAt),
        and(
          eq(generatedScene.createdAt, cursor.createdAt),
          lt(generatedScene.publicId, cursor.publicId),
        ),
      ) as SQL,
    );
  }
  let rows: { publicId: string; spec: unknown; createdAt: Date }[];
  try {
    rows = await db
      .select({
        publicId: generatedScene.publicId,
        spec: generatedScene.spec,
        createdAt: generatedScene.createdAt,
      })
      .from(generatedScene)
      .where(and(...conditions))
      .orderBy(desc(generatedScene.createdAt), desc(generatedScene.publicId))
      .limit(SCENE_LIST_PAGE_SIZE + 1);
  } catch (error) {
    if (isMissingSchemaError(error)) return { items: [], nextCursor: null };
    throw error;
  }
  const page = rows.slice(0, SCENE_LIST_PAGE_SIZE);
  const items: SceneListItem[] = [];
  for (const row of page) {
    const spec = storedSpec(row.spec);
    const palette = spec?.palettes[0];
    if (!(spec && palette)) continue;
    items.push({
      id: row.publicId,
      name: spec.name,
      swatch: [...palette.family],
      createdAt: row.createdAt.toISOString(),
    });
  }
  const last = page.at(-1);
  return {
    items,
    nextCursor:
      rows.length > SCENE_LIST_PAGE_SIZE && last
        ? encodeCursor({ createdAt: last.createdAt, publicId: last.publicId })
        : null,
  };
}

/**
 * Deletes a workspace's ready scene: its spec, name and prompt are cleared
 * and the row stays, so it still counts for its month (no refund). False
 * when the workspace has no such scene.
 */
export async function deleteWorkspaceScene(
  organizationId: string,
  publicId: string,
): Promise<boolean> {
  if (!isGeneratedSceneId(publicId)) return false;
  try {
    const deleted = await db
      .update(generatedScene)
      .set({ status: "deleted", spec: null, name: null, prompt: "" })
      .where(
        and(
          eq(generatedScene.publicId, publicId),
          eq(generatedScene.organizationId, organizationId),
          eq(generatedScene.status, "ready"),
        ),
      )
      .returning({ id: generatedScene.id });
    return deleted.length > 0;
  } catch (error) {
    if (isMissingSchemaError(error)) return false;
    throw error;
  }
}
