import "server-only";

import {
  database as db,
  scimGroup,
  scimGroupMember,
  scimUser,
} from "@repo/database";
import { and, count, eq, inArray } from "drizzle-orm";
import { isMissingTableError } from "@/lib/affiliates/missing-table";
import type { ScimFilter, ScimGroupRecord } from "./protocol";
import { ScimFailure } from "./users";

const MAX_GROUPS = 200;
const MAX_MEMBERS = 200;

async function missing(error: unknown): Promise<never> {
  if (isMissingTableError(error)) {
    throw new ScimFailure(503, "SCIM tables aren't ready yet.");
  }
  throw error;
}

async function membersOf(
  groupId: string,
): Promise<{ value: string; display: string }[]> {
  const rows = await db
    .select({
      value: scimUser.id,
      display: scimUser.userName,
    })
    .from(scimGroupMember)
    .innerJoin(scimUser, eq(scimUser.id, scimGroupMember.scimUserId))
    .where(eq(scimGroupMember.groupId, groupId))
    .limit(MAX_MEMBERS);
  return rows;
}

async function asRecord(
  row: typeof scimGroup.$inferSelect,
): Promise<ScimGroupRecord> {
  return {
    id: row.id,
    displayName: row.displayName,
    externalId: row.externalId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    members: await membersOf(row.id),
  };
}

function memberIds(body: Record<string, unknown>): string[] {
  if (!Array.isArray(body.members)) return [];
  const ids: string[] = [];
  for (const item of body.members.slice(0, MAX_MEMBERS)) {
    if (!item || typeof item !== "object") continue;
    const value = String((item as { value?: unknown }).value ?? "").trim();
    if (value) ids.push(value);
  }
  return [...new Set(ids)];
}

async function replaceMembers(
  organizationId: string,
  groupId: string,
  ids: string[],
): Promise<void> {
  await db.delete(scimGroupMember).where(eq(scimGroupMember.groupId, groupId));
  if (ids.length === 0) return;
  const users = await db
    .select({ id: scimUser.id })
    .from(scimUser)
    .where(
      and(
        eq(scimUser.organizationId, organizationId),
        inArray(scimUser.id, ids),
      ),
    );
  for (const person of users) {
    await db.insert(scimGroupMember).values({
      id: crypto.randomUUID(),
      groupId,
      scimUserId: person.id,
    });
  }
}

export async function listScimGroups(
  organizationId: string,
  filter: ScimFilter | null,
  startIndex: number,
  countSize: number,
): Promise<{ rows: ScimGroupRecord[]; total: number }> {
  try {
    const where = filter
      ? and(
          eq(scimGroup.organizationId, organizationId),
          filter.attribute === "displayName"
            ? eq(scimGroup.displayName, filter.value)
            : filter.attribute === "id"
              ? eq(scimGroup.id, filter.value)
              : eq(scimGroup.externalId, filter.value),
        )
      : eq(scimGroup.organizationId, organizationId);
    const [totalRow] = await db
      .select({ value: count() })
      .from(scimGroup)
      .where(where);
    const rows = await db
      .select()
      .from(scimGroup)
      .where(where)
      .limit(Math.min(countSize, MAX_GROUPS))
      .offset(startIndex - 1);
    const records: ScimGroupRecord[] = [];
    for (const row of rows) records.push(await asRecord(row));
    return { rows: records, total: totalRow?.value ?? 0 };
  } catch (error) {
    return missing(error);
  }
}

export async function getScimGroup(
  organizationId: string,
  id: string,
): Promise<ScimGroupRecord> {
  try {
    const [row] = await db
      .select()
      .from(scimGroup)
      .where(
        and(eq(scimGroup.organizationId, organizationId), eq(scimGroup.id, id)),
      )
      .limit(1);
    if (!row) throw new ScimFailure(404, "Group not found.");
    return asRecord(row);
  } catch (error) {
    if (error instanceof ScimFailure) throw error;
    return missing(error);
  }
}

export async function createScimGroup(
  organizationId: string,
  body: Record<string, unknown>,
): Promise<ScimGroupRecord> {
  const displayName = String(body.displayName ?? "")
    .trim()
    .slice(0, 120);
  if (!displayName) {
    throw new ScimFailure(400, "displayName is required.", "invalidValue");
  }
  const externalId =
    typeof body.externalId === "string" ? body.externalId.slice(0, 120) : null;
  try {
    const [row] = await db
      .insert(scimGroup)
      .values({
        id: crypto.randomUUID(),
        organizationId,
        displayName,
        externalId,
      })
      .returning();
    if (!row) throw new ScimFailure(500, "Couldn't create the group.");
    await replaceMembers(organizationId, row.id, memberIds(body));
    return asRecord(row);
  } catch (error) {
    if (error instanceof ScimFailure) throw error;
    return missing(error);
  }
}

export async function replaceScimGroup(
  organizationId: string,
  id: string,
  body: Record<string, unknown>,
): Promise<ScimGroupRecord> {
  const displayName = String(body.displayName ?? "")
    .trim()
    .slice(0, 120);
  if (!displayName) {
    throw new ScimFailure(400, "displayName is required.", "invalidValue");
  }
  try {
    const [row] = await db
      .update(scimGroup)
      .set({ displayName, updatedAt: new Date() })
      .where(
        and(eq(scimGroup.organizationId, organizationId), eq(scimGroup.id, id)),
      )
      .returning();
    if (!row) throw new ScimFailure(404, "Group not found.");
    await replaceMembers(organizationId, id, memberIds(body));
    return asRecord(row);
  } catch (error) {
    if (error instanceof ScimFailure) throw error;
    return missing(error);
  }
}

export async function deleteScimGroup(
  organizationId: string,
  id: string,
): Promise<void> {
  try {
    const deleted = await db
      .delete(scimGroup)
      .where(
        and(eq(scimGroup.organizationId, organizationId), eq(scimGroup.id, id)),
      )
      .returning({ id: scimGroup.id });
    if (deleted.length === 0) throw new ScimFailure(404, "Group not found.");
  } catch (error) {
    if (error instanceof ScimFailure) throw error;
    await missing(error);
  }
}
