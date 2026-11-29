import "server-only";

import { database as db, folder, qrCode, qrCodeTag, tag } from "@repo/database";
import cuid from "cuid";
import {
  and,
  asc,
  count,
  eq,
  inArray,
  isNotNull,
  isNull,
  type SQL,
} from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertBindableDomains } from "@/app/(app)/dashboard/domains/_lib/domains";
import { codeEvents, codeEventsByIds } from "@/ee/audit-log/code-events";
import { changedFields } from "@/ee/audit-log/metadata";
import { recordAuditEvent } from "@/ee/audit-log/record";
import {
  CODE_ACTION_MESSAGES,
  type CodeActionMessages,
  ownMessage,
} from "@/lib/code-actions/messages";
import { codeActionText } from "@/lib/code-actions/messages-server";
import { dynamicCodeLimit } from "@/lib/code-limit";
import { HttpError } from "@/lib/error-response";
import { assertNotFrozen, resyncFreeze } from "@/lib/freeze/server";
import { noteLimitUsage } from "@/lib/limit-notices";
import { can } from "@/lib/permissions";
import { assertCan } from "@/lib/permissions-server";
import { getPlanForScope, getPlanLimits } from "@/lib/plans";
import { type ActiveScope, getActiveScope } from "@/lib/scope";
import { logError } from "@/lib/shared";
import { UnauthorizedError, ValidationError } from "@/types/errors";
import {
  type FolderRow,
  folderPath,
  folderSubtreeIds,
  MAX_BULK_IDS,
  MAX_FOLDER_DEPTH,
  MAX_FOLDER_NAME,
  MAX_FOLDERS,
  MAX_NOTES_LENGTH,
  MAX_TAG_NAME,
  MAX_TAGS,
  MAX_TAGS_PER_CODE,
  subtreeHeight,
  TAG_COLORS,
  type TagColor,
} from "./organize-shared";
import {
  countUnarchived,
  createCodes,
  enforceCreateRateLimit,
  limitReached,
  MAX_TITLE_LENGTH,
  type QrCodeView,
  scopeWhere,
} from "./qr-codes";

/**
 * Organizing dynamic codes: folders, tags, favourites, notes, duplicates,
 * the trash and bulk actions. Server actions (actions/folders.ts, tags.ts,
 * bulk-codes.ts) are thin wrappers around these.
 *
 * Team rule: any member may organize; renaming or deleting a folder or tag
 * and trashing or purging codes is limited to what the member created
 * (owners and admins may act on everything).
 */

// ─── Messages ────────────────────────────────────────────────────────────────

/**
 * What this module says (CODE_ACTION_MESSAGES.organize), in English: errors
 * keep it, for logs and other callers (the CSV import, migrations), and
 * runOrganize says it again in the language of the page that called the
 * action.
 */
const SAY = CODE_ACTION_MESSAGES.organize;

/** Those messages in any language (codeActions.organize in messages/en.json). */
export type OrganizeMessages = CodeActionMessages["organize"];

/**
 * A ValidationError that names a folder or tag: its message is the English,
 * and messageIn() says it from another language's messages with the same
 * name, which matching the words (ownMessage) can't.
 */
export class OrganizeValidationError extends ValidationError {
  private readonly say: (messages: OrganizeMessages) => string;

  constructor(say: (messages: OrganizeMessages) => string) {
    super(say(SAY));
    this.say = say;
  }

  /** The message from `messages` (another language's set). */
  messageIn(messages: OrganizeMessages): string {
    return this.say(messages);
  }
}

// ─── Action plumbing ─────────────────────────────────────────────────────────

export type OrganizeErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "LIMIT_REACHED"
  | "PLAN_REQUIRED"
  | "RATE_LIMITED"
  | "DOMAIN_NOT_VERIFIED"
  | "UNKNOWN_ERROR";

export type OrganizeResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: {
        code: OrganizeErrorCode;
        message: string;
        /**
         * Set when LIMIT_REACHED is the plan's active-code cap (402), which
         * an upgrade lifts; folder and tag caps (400) are the same for all.
         */
        meter?: "dynamicCodes";
        /** RATE_LIMITED: when to try again */
        retryAfterSeconds?: number;
      };
    };

const KNOWN_CODES = new Set<string>([
  "NOT_FOUND",
  "FORBIDDEN",
  "LIMIT_REACHED",
  "PLAN_REQUIRED",
  "RATE_LIMITED",
  "DOMAIN_NOT_VERIFIED",
]);

/** An action's error as its result (exported for tests). */
export function organizeFailure(
  error: unknown,
  action: string,
): OrganizeResult<never> {
  if (error instanceof UnauthorizedError) {
    return {
      success: false,
      error: { code: "UNAUTHORIZED", message: SAY.signIn },
    };
  }
  if (error instanceof ValidationError) {
    return {
      success: false,
      error: { code: "VALIDATION_ERROR", message: error.message },
    };
  }
  if (error instanceof HttpError) {
    return {
      success: false,
      error: {
        code: KNOWN_CODES.has(error.code)
          ? (error.code as OrganizeErrorCode)
          : error.status === 400 || error.status === 422
            ? "VALIDATION_ERROR"
            : "UNKNOWN_ERROR",
        message: error.message,
        ...(error.code === "LIMIT_REACHED" && error.status === 402
          ? { meter: "dynamicCodes" as const }
          : {}),
        ...(error.headers?.["Retry-After"]
          ? { retryAfterSeconds: Number(error.headers["Retry-After"]) }
          : {}),
      },
    };
  }
  logError(error as Error, { action });
  return {
    success: false,
    error: { code: "UNKNOWN_ERROR", message: SAY.failed },
  };
}

/**
 * organizeFailure in the language of the page that called the action
 * (codeActionText: `pageLocale`, else the person's): this module's own
 * messages from the catalog, with the name an OrganizeValidationError
 * carries; other modules' messages (the code service, the CSV import) as
 * they wrote them. The catalog is read only for one of this module's own.
 */
async function organizeFailureIn(
  error: unknown,
  action: string,
  pageLocale: string | undefined,
): Promise<OrganizeResult<never>> {
  const result = organizeFailure(error, action);
  if (result.success) return result;
  const named = error instanceof OrganizeValidationError ? error : null;
  const { message } = result.error;
  if (!(named || Object.values(SAY).includes(message))) return result;
  const text = (await codeActionText({ pageLocale })).organize;
  return {
    ...result,
    error: {
      ...result.error,
      message: named ? named.messageIn(text) : ownMessage(SAY, text, message),
    },
  };
}

export function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues[0]?.message ?? SAY.invalidInput,
    );
  }
  return result.data;
}

/**
 * Resolves the caller's scope (never from the client), runs `fn`, maps
 * errors, saying this module's messages in the person's language (or
 * `pageLocale`'s, the calling page's useLocale(), when it sends one).
 * Everything here changes codes unless `access` says "read", so it needs a
 * role that may write (lib/permissions.ts).
 */
export async function runOrganize<T>(
  action: string,
  fn: (scope: ActiveScope) => Promise<T>,
  {
    revalidate = true,
    access = "write",
    pageLocale,
  }: {
    revalidate?: boolean;
    access?: "read" | "write";
    pageLocale?: string;
  } = {},
): Promise<OrganizeResult<T>> {
  try {
    const scope = await getActiveScope();
    if (access === "write") assertCan(scope, "content.write");
    const data = await fn(scope);
    if (revalidate) revalidatePath("/dashboard", "layout");
    return { success: true, data };
  } catch (error) {
    return await organizeFailureIn(error, action, pageLocale);
  }
}

// ─── Schemas ─────────────────────────────────────────────────────────────────

export const idSchema = z.string().trim().min(1).max(64);

export const idsSchema = z
  .array(idSchema)
  .min(1, SAY.selectAtLeastOne)
  .max(MAX_BULK_IDS, SAY.selectUpTo)
  .transform((ids) => [...new Set(ids)]);

const collapse = (value: string) => value.replace(/\s+/g, " ");

export const folderNameSchema = z
  .string()
  .trim()
  .min(1, SAY.folderNameRequired)
  .max(MAX_FOLDER_NAME, SAY.folderNameTooLong)
  .refine((value) => !value.includes("/"), SAY.folderNameSlash)
  .transform(collapse);

export const tagNameSchema = z
  .string()
  .trim()
  .min(1, SAY.tagNameRequired)
  .max(MAX_TAG_NAME, SAY.tagNameTooLong)
  .refine((value) => !/[;|,]/.test(value), SAY.tagNameCharacters)
  .transform(collapse);

export const tagColorSchema = z.enum(TAG_COLORS);

export const notesSchema = z
  .string()
  .max(MAX_NOTES_LENGTH, SAY.notesTooLong)
  .transform((value) => value.trim() || null);

// ─── Scope helpers ───────────────────────────────────────────────────────────

const folderScope = (scope: ActiveScope): SQL =>
  scope.organizationId
    ? eq(folder.organizationId, scope.organizationId)
    : (and(
        eq(folder.userId, scope.userId),
        isNull(folder.organizationId),
      ) as SQL);

const tagScope = (scope: ActiveScope): SQL =>
  scope.organizationId
    ? eq(tag.organizationId, scope.organizationId)
    : (and(eq(tag.userId, scope.userId), isNull(tag.organizationId)) as SQL);

/** Owners and admins act on everything in a team; members on what they created. */
const canManageAll = (scope: ActiveScope) =>
  !scope.organizationId || can(scope.role, "content.manageAll");

/** Narrows a code query to what the caller may trash or purge. */
const deletableWhere = (scope: ActiveScope): SQL | undefined =>
  canManageAll(scope) ? undefined : eq(qrCode.userId, scope.userId);

function assertCreator(
  scope: ActiveScope,
  row: { userId: string },
  what: "folders" | "tags",
) {
  if (!canManageAll(scope) && row.userId !== scope.userId) {
    throw new HttpError(
      403,
      "FORBIDDEN",
      what === "folders" ? SAY.othersFolders : SAY.othersTags,
    );
  }
}

const sameName = (a: string, b: string) =>
  a.localeCompare(b, "en", { sensitivity: "accent" }) === 0;

// ─── Folders ─────────────────────────────────────────────────────────────────

interface FolderRecord {
  id: string;
  userId: string;
  name: string;
  parentId: string | null;
  position: number;
}

async function scopeFolders(scope: ActiveScope): Promise<FolderRecord[]> {
  return db
    .select({
      id: folder.id,
      userId: folder.userId,
      name: folder.name,
      parentId: folder.parentId,
      position: folder.position,
    })
    .from(folder)
    .where(folderScope(scope))
    .orderBy(asc(folder.position), asc(folder.name))
    .limit(MAX_FOLDERS + 1);
}

function requireFolder(folders: FolderRecord[], id: string): FolderRecord {
  const row = folders.find((candidate) => candidate.id === id);
  if (!row) throw new HttpError(404, "NOT_FOUND", SAY.folderNotFound);
  return row;
}

function assertUniqueSibling(
  folders: FolderRecord[],
  parentId: string | null,
  name: string,
  exceptId?: string,
) {
  const taken = folders.some(
    (row) =>
      row.parentId === parentId &&
      row.id !== exceptId &&
      sameName(row.name, name),
  );
  if (taken) {
    throw new OrganizeValidationError((say) => say.folderExists({ name }));
  }
}

function assertDepth(
  folders: FolderRecord[],
  parentId: string | null,
  height = 1,
) {
  const parentDepth = parentId ? folderPath(folders, parentId).length : 0;
  if (parentDepth + height > MAX_FOLDER_DEPTH) {
    throw new ValidationError(SAY.folderDepth);
  }
}

const nextPosition = (folders: FolderRecord[], parentId: string | null) =>
  folders
    .filter((row) => row.parentId === parentId)
    .reduce((highest, row) => Math.max(highest, row.position + 1), 0);

/** Every folder of the scope with its count of active codes. */
export async function listFolders(scope: ActiveScope): Promise<FolderRow[]> {
  const [folders, counts] = await Promise.all([
    scopeFolders(scope),
    db
      .select({ folderId: qrCode.folderId, total: count() })
      .from(qrCode)
      .where(
        and(
          scopeWhere(scope),
          isNotNull(qrCode.folderId),
          isNull(qrCode.archivedAt),
          isNull(qrCode.deletedAt),
        ),
      )
      .groupBy(qrCode.folderId),
  ]);
  const totals = new Map(counts.map((row) => [row.folderId, row.total]));
  return folders.slice(0, MAX_FOLDERS).map(({ userId: _userId, ...row }) => ({
    ...row,
    codeCount: totals.get(row.id) ?? 0,
  }));
}

export async function createFolder(
  scope: ActiveScope,
  { name, parentId }: { name: string; parentId: string | null },
): Promise<FolderRow> {
  const folders = await scopeFolders(scope);
  if (folders.length >= MAX_FOLDERS) {
    throw new HttpError(400, "LIMIT_REACHED", SAY.folderLimit);
  }
  if (parentId) requireFolder(folders, parentId);
  assertDepth(folders, parentId);
  assertUniqueSibling(folders, parentId, name);

  const row = {
    id: cuid(),
    userId: scope.userId,
    organizationId: scope.organizationId,
    parentId,
    name,
    position: nextPosition(folders, parentId),
    createdAt: new Date(),
  };
  await db.insert(folder).values(row);
  recordAuditEvent(scope, {
    action: "folder.created",
    target: { type: "folder", id: row.id, label: name },
  });
  return { id: row.id, name, parentId, position: row.position, codeCount: 0 };
}

export async function renameFolder(
  scope: ActiveScope,
  { id, name }: { id: string; name: string },
): Promise<void> {
  const folders = await scopeFolders(scope);
  const current = requireFolder(folders, id);
  assertCreator(scope, current, "folders");
  assertUniqueSibling(folders, current.parentId, name, id);
  await db
    .update(folder)
    .set({ name })
    .where(and(eq(folder.id, id), folderScope(scope)));
  if (current.name !== name) {
    recordAuditEvent(scope, {
      action: "folder.renamed",
      target: { type: "folder", id, label: name },
      metadata: changedFields({ name: current.name }, { name }),
    });
  }
}

export async function moveFolder(
  scope: ActiveScope,
  { id, parentId }: { id: string; parentId: string | null },
): Promise<void> {
  const folders = await scopeFolders(scope);
  const current = requireFolder(folders, id);
  assertCreator(scope, current, "folders");
  if (current.parentId === parentId) return;
  if (parentId) {
    requireFolder(folders, parentId);
    if (folderSubtreeIds(folders, id).has(parentId)) {
      throw new ValidationError(SAY.folderIntoItself);
    }
  }
  assertDepth(folders, parentId, subtreeHeight(folders, id));
  assertUniqueSibling(folders, parentId, current.name, id);
  await db
    .update(folder)
    .set({ parentId, position: nextPosition(folders, parentId) })
    .where(and(eq(folder.id, id), folderScope(scope)));
}

/** Its codes and subfolders move up to the parent folder (or the top level). */
export async function deleteFolder(
  scope: ActiveScope,
  id: string,
): Promise<{ parentId: string | null }> {
  const folders = await scopeFolders(scope);
  const current = requireFolder(folders, id);
  assertCreator(scope, current, "folders");
  const parentId = current.parentId;
  await db.batch([
    db
      .update(qrCode)
      .set({ folderId: parentId })
      .where(and(eq(qrCode.folderId, id), scopeWhere(scope))),
    db
      .update(folder)
      .set({ parentId })
      .where(and(eq(folder.parentId, id), folderScope(scope))),
    db.delete(folder).where(and(eq(folder.id, id), folderScope(scope))),
  ]);
  recordAuditEvent(scope, {
    action: "folder.deleted",
    target: { type: "folder", id, label: current.name },
  });
  return { parentId };
}

/**
 * Folder ids for slash paths ("Marketing / Spring"), creating missing ones.
 * Keys of the result are the paths joined with "/" in lower case.
 */
export async function resolveFolderPaths(
  scope: ActiveScope,
  paths: string[][],
): Promise<Map<string, string>> {
  const folders = await scopeFolders(scope);
  const result = new Map<string, string>();
  const created: (typeof folder.$inferInsert)[] = [];

  const childId = (parentId: string | null, name: string, depth: number) => {
    const existing = folders.find(
      (row) => row.parentId === parentId && sameName(row.name, name),
    );
    if (existing) return existing.id;
    if (depth > MAX_FOLDER_DEPTH) {
      throw new ValidationError(SAY.folderDepth);
    }
    if (folders.length >= MAX_FOLDERS) {
      throw new HttpError(400, "LIMIT_REACHED", SAY.folderLimit);
    }
    const row: FolderRecord = {
      id: cuid(),
      userId: scope.userId,
      name,
      parentId,
      position: nextPosition(folders, parentId),
    };
    folders.push(row);
    created.push({
      ...row,
      organizationId: scope.organizationId,
      createdAt: new Date(),
    });
    return row.id;
  };

  for (const path of paths) {
    let parentId: string | null = null;
    for (const [index, name] of path.entries()) {
      parentId = childId(parentId, name, index + 1);
      result.set(
        path
          .slice(0, index + 1)
          .join("/")
          .toLowerCase(),
        parentId,
      );
    }
  }
  if (created.length > 0) {
    await db.insert(folder).values(created);
    recordAuditEvent(
      scope,
      created.map((row) => ({
        action: "folder.created" as const,
        target: { type: "folder" as const, id: row.id, label: row.name },
      })),
    );
  }
  return result;
}

/** Folder names in the scope that already exist, for import previews. */
export async function existingFolderPaths(
  scope: ActiveScope,
): Promise<Set<string>> {
  const folders = await scopeFolders(scope);
  return new Set(
    folders.map((row) =>
      folderPath(folders, row.id)
        .map((part) => part.name)
        .join("/")
        .toLowerCase(),
    ),
  );
}

// ─── Tags ────────────────────────────────────────────────────────────────────

export interface TagRow {
  id: string;
  name: string;
  color: TagColor;
  codeCount: number;
}

async function scopeTags(scope: ActiveScope) {
  return db
    .select({
      id: tag.id,
      userId: tag.userId,
      name: tag.name,
      color: tag.color,
    })
    .from(tag)
    .where(tagScope(scope))
    .orderBy(asc(tag.name))
    .limit(MAX_TAGS + 1);
}

const asColor = (value: string | null): TagColor =>
  TAG_COLORS.includes(value as TagColor) ? (value as TagColor) : "gray";

export async function listTags(scope: ActiveScope): Promise<TagRow[]> {
  const [tags, counts] = await Promise.all([
    scopeTags(scope),
    db
      .select({ tagId: qrCodeTag.tagId, total: count() })
      .from(qrCodeTag)
      .innerJoin(qrCode, eq(qrCode.id, qrCodeTag.qrCodeId))
      .where(and(scopeWhere(scope), isNull(qrCode.deletedAt)))
      .groupBy(qrCodeTag.tagId),
  ]);
  const totals = new Map(counts.map((row) => [row.tagId, row.total]));
  return tags.slice(0, MAX_TAGS).map((row) => ({
    id: row.id,
    name: row.name,
    color: asColor(row.color),
    codeCount: totals.get(row.id) ?? 0,
  }));
}

function assertUniqueTag(
  tags: { id: string; name: string }[],
  name: string,
  exceptId?: string,
) {
  if (tags.some((row) => row.id !== exceptId && sameName(row.name, name))) {
    throw new OrganizeValidationError((say) => say.tagExists({ name }));
  }
}

export async function createTag(
  scope: ActiveScope,
  { name, color }: { name: string; color: TagColor },
): Promise<TagRow> {
  const tags = await scopeTags(scope);
  if (tags.length >= MAX_TAGS) {
    throw new HttpError(400, "LIMIT_REACHED", SAY.tagLimit);
  }
  assertUniqueTag(tags, name);
  const row = {
    id: cuid(),
    userId: scope.userId,
    organizationId: scope.organizationId,
    name,
    color,
    createdAt: new Date(),
  };
  await db.insert(tag).values(row);
  recordAuditEvent(scope, {
    action: "tag.created",
    target: { type: "tag", id: row.id, label: name },
  });
  return { id: row.id, name, color, codeCount: 0 };
}

export async function updateTag(
  scope: ActiveScope,
  { id, name, color }: { id: string; name?: string; color?: TagColor },
): Promise<void> {
  const tags = await scopeTags(scope);
  const current = tags.find((row) => row.id === id);
  if (!current) throw new HttpError(404, "NOT_FOUND", SAY.tagNotFound);
  assertCreator(scope, current, "tags");
  if (name !== undefined) assertUniqueTag(tags, name, id);
  await db
    .update(tag)
    .set({
      ...(name !== undefined && { name }),
      ...(color !== undefined && { color }),
    })
    .where(and(eq(tag.id, id), tagScope(scope)));
  if (name !== undefined && name !== current.name) {
    recordAuditEvent(scope, {
      action: "tag.renamed",
      target: { type: "tag", id, label: name },
      metadata: changedFields({ name: current.name }, { name }),
    });
  }
}

export async function deleteTag(scope: ActiveScope, id: string): Promise<void> {
  const tags = await scopeTags(scope);
  const current = tags.find((row) => row.id === id);
  if (!current) throw new HttpError(404, "NOT_FOUND", SAY.tagNotFound);
  assertCreator(scope, current, "tags");
  // qr_code_tag rows go with it (on delete cascade).
  await db.delete(tag).where(and(eq(tag.id, id), tagScope(scope)));
  recordAuditEvent(scope, {
    action: "tag.deleted",
    target: { type: "tag", id, label: current.name },
  });
}

/** Tag ids by lower-case name, creating missing tags (round-robin colors). */
export async function resolveTagNames(
  scope: ActiveScope,
  names: string[],
): Promise<Map<string, string>> {
  const tags = await scopeTags(scope);
  const result = new Map<string, string>();
  const created: (typeof tag.$inferInsert)[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (result.has(key)) continue;
    const existing = tags.find((row) => sameName(row.name, name));
    if (existing) {
      result.set(key, existing.id);
      continue;
    }
    if (tags.length + created.length >= MAX_TAGS) {
      throw new HttpError(400, "LIMIT_REACHED", SAY.tagLimit);
    }
    const row = {
      id: cuid(),
      userId: scope.userId,
      organizationId: scope.organizationId,
      name,
      color: TAG_COLORS[(tags.length + created.length) % TAG_COLORS.length],
      createdAt: new Date(),
    };
    created.push(row);
    result.set(key, row.id);
  }
  if (created.length > 0) {
    await db.insert(tag).values(created);
    recordAuditEvent(
      scope,
      created.map((row) => ({
        action: "tag.created" as const,
        target: { type: "tag" as const, id: row.id, label: row.name },
      })),
    );
  }
  return result;
}

/** Existing tag names of the scope (lower case), for import previews. */
export async function existingTagNames(
  scope: ActiveScope,
): Promise<Set<string>> {
  return new Set((await scopeTags(scope)).map((row) => row.name.toLowerCase()));
}

async function assertScopeTags(scope: ActiveScope, tagIds: string[]) {
  if (tagIds.length === 0) return;
  const rows = await db
    .select({ id: tag.id })
    .from(tag)
    .where(and(inArray(tag.id, tagIds), tagScope(scope)));
  if (rows.length !== new Set(tagIds).size) {
    throw new HttpError(404, "NOT_FOUND", SAY.tagNotFound);
  }
}

/**
 * A CSV import's batch-wide folder and tags: NOT_FOUND unless they belong to
 * the scope.
 */
export async function assertImportTargets(
  scope: ActiveScope,
  folderId: string | null,
  tagIds: string[],
): Promise<void> {
  if (folderId) requireFolder(await scopeFolders(scope), folderId);
  await assertScopeTags(scope, tagIds);
}

// ─── Codes: organize ─────────────────────────────────────────────────────────

/** Codes of the scope among `ids` (outside the trash unless `trashed`). */
function codesWhere(
  scope: ActiveScope,
  ids: string[],
  { trashed = false } = {},
): SQL {
  return and(
    inArray(qrCode.id, ids),
    scopeWhere(scope),
    trashed ? isNotNull(qrCode.deletedAt) : isNull(qrCode.deletedAt),
  ) as SQL;
}

const updatedCount = (rows: unknown[]) => ({ updated: rows.length });

/** What a change returns for the audit log's row names. */
const CODE_NAME = { id: qrCode.id, title: qrCode.title, slug: qrCode.slug };

export async function setFavorite(
  scope: ActiveScope,
  ids: string[],
  favorite: boolean,
) {
  return updatedCount(
    await db
      .update(qrCode)
      .set({ isFavorite: favorite })
      .where(codesWhere(scope, ids))
      .returning({ id: qrCode.id }),
  );
}

export async function setNotes(
  scope: ActiveScope,
  id: string,
  notes: string | null,
): Promise<void> {
  const rows = await db
    .update(qrCode)
    .set({ notes })
    .where(codesWhere(scope, [id]))
    .returning({ id: qrCode.id });
  if (rows.length === 0) {
    throw new HttpError(404, "NOT_FOUND", SAY.codeNotFound);
  }
}

export async function moveCodes(
  scope: ActiveScope,
  ids: string[],
  folderId: string | null,
) {
  const into = folderId
    ? requireFolder(await scopeFolders(scope), folderId)
    : null;
  const moved = await db
    .update(qrCode)
    .set({ folderId })
    .where(codesWhere(scope, ids))
    .returning(CODE_NAME);
  recordAuditEvent(
    scope,
    codeEvents("code.moved_to_folder", moved, {
      after: { folder: into?.name ?? "No folder" },
    }),
  );
  return updatedCount(moved);
}

async function assertTagRoom(ids: string[], adding: string[]) {
  if (adding.length === 0) return;
  const rows = await db
    .select({ codeId: qrCodeTag.qrCodeId, tagId: qrCodeTag.tagId })
    .from(qrCodeTag)
    .where(inArray(qrCodeTag.qrCodeId, ids));
  const tagsByCode = new Map<string, Set<string>>();
  for (const row of rows) {
    const set = tagsByCode.get(row.codeId) ?? new Set();
    set.add(row.tagId);
    tagsByCode.set(row.codeId, set);
  }
  for (const id of ids) {
    const tags = new Set([...(tagsByCode.get(id) ?? []), ...adding]);
    if (tags.size > MAX_TAGS_PER_CODE) {
      throw new ValidationError(SAY.tagsPerCode);
    }
  }
}

/** Adds and/or removes tags on several codes. */
export async function tagCodes(
  scope: ActiveScope,
  ids: string[],
  { add = [], remove = [] }: { add?: string[]; remove?: string[] },
) {
  await assertScopeTags(scope, [...add, ...remove]);
  const codes = await db
    .select({ id: qrCode.id })
    .from(qrCode)
    .where(codesWhere(scope, ids));
  const codeIds = codes.map((row) => row.id);
  if (codeIds.length === 0) return { updated: 0 };
  const adding = add.filter((id) => !remove.includes(id));
  await assertTagRoom(codeIds, adding);

  if (remove.length > 0) {
    await db
      .delete(qrCodeTag)
      .where(
        and(
          inArray(qrCodeTag.qrCodeId, codeIds),
          inArray(qrCodeTag.tagId, remove),
        ),
      );
  }
  if (adding.length > 0) {
    await db
      .insert(qrCodeTag)
      .values(
        codeIds.flatMap((qrCodeId) =>
          adding.map((tagId) => ({ qrCodeId, tagId })),
        ),
      )
      .onConflictDoNothing();
  }
  return { updated: codeIds.length };
}

/** Replaces one code's tags. */
export async function setCodeTags(
  scope: ActiveScope,
  codeId: string,
  tagIds: string[],
): Promise<void> {
  const unique = [...new Set(tagIds)];
  if (unique.length > MAX_TAGS_PER_CODE) {
    throw new ValidationError(SAY.tagsPerCode);
  }
  await assertScopeTags(scope, unique);
  const [code] = await db
    .select({ id: qrCode.id })
    .from(qrCode)
    .where(codesWhere(scope, [codeId]));
  if (!code) throw new HttpError(404, "NOT_FOUND", SAY.codeNotFound);

  const clear = db.delete(qrCodeTag).where(eq(qrCodeTag.qrCodeId, codeId));
  if (unique.length === 0) {
    await clear;
    return;
  }
  await db.batch([
    clear,
    db
      .insert(qrCodeTag)
      .values(unique.map((tagId) => ({ qrCodeId: codeId, tagId })))
      .onConflictDoNothing(),
  ]);
}

// ─── Codes: state ────────────────────────────────────────────────────────────

/**
 * Paused codes send visitors to the owner's fallback URL or a neutral
 * "paused" page (lib/redirect/lifecycle.ts). Available on every plan.
 */
export async function setPaused(
  scope: ActiveScope,
  ids: string[],
  paused: boolean,
) {
  // Frozen over a Free limit (lib/freeze): pausing is an option; archive
  // instead. The whole batch answers, so the person sees why.
  const [frozen] = await db
    .select({ id: qrCode.id, frozenAt: qrCode.frozenAt })
    .from(qrCode)
    .where(and(codesWhere(scope, ids), isNotNull(qrCode.frozenAt)))
    .limit(1);
  if (frozen) await assertNotFrozen(scope, frozen);
  const changed = await db
    .update(qrCode)
    .set({ pausedAt: paused ? new Date() : null })
    .where(
      and(
        codesWhere(scope, ids),
        paused ? isNull(qrCode.pausedAt) : isNotNull(qrCode.pausedAt),
      ),
    )
    .returning(CODE_NAME);
  recordAuditEvent(
    scope,
    codeEvents(paused ? "code.paused" : "code.resumed", changed),
  );
  return updatedCount(changed);
}

/** Re-activating codes (unarchive, restore) needs free plan slots. */
async function withSlotCheck(
  scope: ActiveScope,
  adding: number,
  apply: () => Promise<string[]>,
  undo: (ids: string[]) => Promise<unknown>,
): Promise<string[]> {
  // The plan's codes plus what invites added (lib/code-limit.ts).
  const { limit, bonus } = await dynamicCodeLimit(scope);
  const capped = adding > 0 && Number.isFinite(limit);
  if (capped && (await countUnarchived(scope)) + adding > limit) {
    throw limitReached(limit, bonus);
  }
  const changed = await apply();
  // Concurrent requests may have used the same slots: re-check after writing.
  if (capped) {
    const used = await countUnarchived(scope);
    if (used > limit) {
      await undo(changed);
      throw limitReached(limit, bonus);
    }
    // Owners hear about it at 90% and 100% (after the response).
    if (changed.length > 0)
      noteLimitUsage(scope, "dynamicCodes", { used, limit, bonus });
  }
  return changed;
}

export async function setArchived(
  scope: ActiveScope,
  ids: string[],
  archived: boolean,
) {
  if (archived) {
    const changed = await db
      .update(qrCode)
      .set({ archivedAt: new Date() })
      .where(and(codesWhere(scope, ids), isNull(qrCode.archivedAt)))
      .returning(CODE_NAME);
    recordAuditEvent(scope, codeEvents("code.archived", changed));
    // Archiving down to the limit thaws frozen codes (lib/freeze).
    if (changed.length > 0) await resyncFreeze(scope);
    return updatedCount(changed);
  }
  const where = and(codesWhere(scope, ids), isNotNull(qrCode.archivedAt));
  const [{ total = 0 } = {}] = await db
    .select({ total: count() })
    .from(qrCode)
    .where(where);
  const changed = await withSlotCheck(
    scope,
    total,
    async () =>
      (
        await db
          .update(qrCode)
          .set({ archivedAt: null })
          .where(where)
          .returning({ id: qrCode.id })
      ).map((row) => row.id),
    (changedIds) =>
      db
        .update(qrCode)
        .set({ archivedAt: new Date() })
        .where(inArray(qrCode.id, changedIds)),
  );
  recordAuditEvent(scope, () => codeEventsByIds("code.unarchived", changed));
  if (changed.length > 0) await resyncFreeze(scope);
  return { updated: changed.length };
}

/** Trashed codes stop redirecting (410) and free their slot; restorable. */
export async function trashCodes(scope: ActiveScope, ids: string[]) {
  const rows = await db
    .update(qrCode)
    .set({ deletedAt: new Date() })
    .where(and(codesWhere(scope, ids), deletableWhere(scope)))
    .returning(CODE_NAME);
  recordAuditEvent(scope, codeEvents("code.trashed", rows));
  // Trashing down to the limit thaws frozen codes (lib/freeze).
  if (rows.length > 0) await resyncFreeze(scope);
  return { updated: rows.length, skipped: ids.length - rows.length };
}

export async function restoreCodes(scope: ActiveScope, ids: string[]) {
  const where = codesWhere(scope, ids, { trashed: true });
  const [{ total = 0 } = {}] = await db
    .select({ total: count() })
    .from(qrCode)
    .where(and(where, isNull(qrCode.archivedAt)));
  const changed = await withSlotCheck(
    scope,
    total,
    async () =>
      (
        await db
          .update(qrCode)
          .set({ deletedAt: null })
          .where(where)
          .returning({ id: qrCode.id })
      ).map((row) => row.id),
    (changedIds) =>
      db
        .update(qrCode)
        .set({ deletedAt: new Date() })
        .where(inArray(qrCode.id, changedIds)),
  );
  recordAuditEvent(scope, () => codeEventsByIds("code.restored", changed));
  if (changed.length > 0) await resyncFreeze(scope);
  return { updated: changed.length };
}

/** Permanently deletes trashed codes with their scan history. */
export async function purgeCodes(scope: ActiveScope, ids: string[]) {
  const rows = await db
    .delete(qrCode)
    .where(
      and(codesWhere(scope, ids, { trashed: true }), deletableWhere(scope)),
    )
    .returning(CODE_NAME);
  recordAuditEvent(scope, codeEvents("code.deleted", rows));
  return { updated: rows.length, skipped: ids.length - rows.length };
}

export async function emptyTrash(scope: ActiveScope) {
  const rows = await db
    .delete(qrCode)
    .where(
      and(
        scopeWhere(scope),
        isNotNull(qrCode.deletedAt),
        deletableWhere(scope),
      ),
    )
    .returning(CODE_NAME);
  recordAuditEvent(scope, codeEvents("code.deleted", rows));
  return { updated: rows.length };
}

export async function countTrash(scope: ActiveScope): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(qrCode)
    .where(and(scopeWhere(scope), isNotNull(qrCode.deletedAt)));
  return row?.total ?? 0;
}

// ─── Codes: duplicate ────────────────────────────────────────────────────────

function copyTitle(title: string | null, destination: string): string {
  const base = title || destination.replace(/^https?:\/\//i, "");
  const suffix = " (copy)";
  return base.length + suffix.length > MAX_TITLE_LENGTH
    ? `${base.slice(0, MAX_TITLE_LENGTH - suffix.length - 1)}…${suffix}`
    : `${base}${suffix}`;
}

/**
 * A new code with the same destination, design, folder, tags, notes and the
 * settings the plan includes. New slug; scans and history are never copied.
 * Counts against the plan like any new code.
 */
export async function duplicateCode(
  scope: ActiveScope,
  id: string,
): Promise<QrCodeView> {
  const [source] = await db
    .select()
    .from(qrCode)
    .where(codesWhere(scope, [id]));
  if (!source) throw new HttpError(404, "NOT_FOUND", SAY.codeNotFound);

  await enforceCreateRateLimit(scope.userId);
  const limits = getPlanLimits(await getPlanForScope(scope));

  let domainId = source.domainId;
  if (domainId) {
    try {
      await assertBindableDomains(scope, [domainId]);
    } catch {
      // The domain left the plan or the scope: the copy uses the default link.
      domainId = null;
    }
  }

  const [copy] = await createCodes(
    scope,
    [
      {
        destinationUrl: source.destinationUrl,
        title: copyTitle(source.title, source.destinationUrl),
        style: source.style,
        domainId,
      },
    ],
    { via: "duplicate" },
  );
  if (!copy) throw new HttpError(503, "UNAVAILABLE", SAY.tryAgain);

  const [tagRows] = await Promise.all([
    db
      .select({ tagId: qrCodeTag.tagId })
      .from(qrCodeTag)
      .where(eq(qrCodeTag.qrCodeId, source.id)),
    db
      .update(qrCode)
      .set({
        kind: source.kind,
        pageId: source.pageId,
        contentType: source.contentType,
        folderId: source.folderId,
        notes: source.notes,
        ...(limits.linkControls && {
          passwordHash: source.passwordHash,
          startsAt: source.startsAt,
          expiresAt: source.expiresAt,
          scanLimit: source.scanLimit,
          fallbackUrl: source.fallbackUrl,
        }),
        ...(limits.routing && { routing: source.routing, utm: source.utm }),
        ...(limits.pixels && { pixels: source.pixels }),
      })
      .where(eq(qrCode.id, copy.id)),
  ]);
  if (tagRows.length > 0) {
    await db
      .insert(qrCodeTag)
      .values(tagRows.map((row) => ({ qrCodeId: copy.id, tagId: row.tagId })))
      .onConflictDoNothing();
  }
  return copy;
}
