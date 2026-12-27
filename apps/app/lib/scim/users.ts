import "server-only";

import { database as db, member, scimUser, user } from "@repo/database";
import { and, count, eq } from "drizzle-orm";
import { isMissingTableError } from "@/lib/affiliates/missing-table";
import { HttpError } from "@/lib/error-response";
import { assertSeatFree } from "@/lib/workspace-join";
import { readActive, type ScimFilter, type ScimUserRecord } from "./protocol";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_USERS = 500;

export class ScimFailure extends Error {
  readonly status: number;
  readonly scimType?: string;
  constructor(status: number, message: string, scimType?: string) {
    super(message);
    this.status = status;
    this.scimType = scimType;
  }
}

function asRecord(row: typeof scimUser.$inferSelect): ScimUserRecord {
  return {
    id: row.id,
    userName: row.userName,
    displayName: row.displayName,
    externalId: row.externalId,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function emailOf(body: Record<string, unknown>): string {
  const userName = String(body.userName ?? "")
    .trim()
    .toLowerCase();
  if (EMAIL.test(userName)) return userName;
  const emails = body.emails;
  if (Array.isArray(emails)) {
    for (const item of emails.slice(0, 10)) {
      if (!item || typeof item !== "object") continue;
      const value = String((item as { value?: unknown }).value ?? "")
        .trim()
        .toLowerCase();
      if (EMAIL.test(value)) return value;
    }
  }
  throw new ScimFailure(
    400,
    "userName must be an email address.",
    "invalidValue",
  );
}

function displayOf(body: Record<string, unknown>, email: string): string {
  const display = String(body.displayName ?? "").trim();
  if (display) return display.slice(0, 120);
  const name = body.name;
  if (name && typeof name === "object") {
    const formatted = String(
      (name as { formatted?: unknown }).formatted ?? "",
    ).trim();
    if (formatted) return formatted.slice(0, 120);
  }
  return email.split("@")[0] ?? email;
}

async function missing(error: unknown): Promise<never> {
  if (isMissingTableError(error)) {
    throw new ScimFailure(503, "SCIM tables aren't ready yet.");
  }
  throw error;
}

export async function listScimUsers(
  organizationId: string,
  filter: ScimFilter | null,
  startIndex: number,
  countSize: number,
): Promise<{ rows: ScimUserRecord[]; total: number }> {
  try {
    const where = filter
      ? and(
          eq(scimUser.organizationId, organizationId),
          filter.attribute === "userName"
            ? eq(scimUser.userName, filter.value.toLowerCase())
            : filter.attribute === "id"
              ? eq(scimUser.id, filter.value)
              : filter.attribute === "externalId"
                ? eq(scimUser.externalId, filter.value)
                : eq(scimUser.displayName, filter.value),
        )
      : eq(scimUser.organizationId, organizationId);
    const [totalRow] = await db
      .select({ value: count() })
      .from(scimUser)
      .where(where);
    const rows = await db
      .select()
      .from(scimUser)
      .where(where)
      .limit(Math.min(countSize, MAX_USERS))
      .offset(startIndex - 1);
    return { rows: rows.map(asRecord), total: totalRow?.value ?? 0 };
  } catch (error) {
    return missing(error);
  }
}

export async function getScimUser(
  organizationId: string,
  id: string,
): Promise<ScimUserRecord> {
  try {
    const [row] = await db
      .select()
      .from(scimUser)
      .where(
        and(eq(scimUser.organizationId, organizationId), eq(scimUser.id, id)),
      )
      .limit(1);
    if (!row) throw new ScimFailure(404, "User not found.");
    return asRecord(row);
  } catch (error) {
    if (error instanceof ScimFailure) throw error;
    return missing(error);
  }
}

async function ensureAccount(email: string, name: string): Promise<string> {
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  if (existing) return existing.id;
  const id = crypto.randomUUID();
  const now = new Date();
  await db.insert(user).values({
    id,
    name,
    email,
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

async function ensureMember(
  organizationId: string,
  userId: string,
  email: string,
): Promise<string> {
  const [existing] = await db
    .select({ id: member.id, role: member.role })
    .from(member)
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId)),
    )
    .limit(1);
  if (existing) return existing.id;
  await assertSeatFree(organizationId, email);
  const id = crypto.randomUUID();
  await db.insert(member).values({
    id,
    organizationId,
    userId,
    role: "member",
    createdAt: new Date(),
  });
  return id;
}

async function dropMember(
  organizationId: string,
  userId: string,
): Promise<void> {
  const [row] = await db
    .select({ id: member.id, role: member.role })
    .from(member)
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId)),
    )
    .limit(1);
  if (!row) return;
  if (row.role.split(",").includes("owner")) {
    throw new ScimFailure(400, "The workspace owner can't be deprovisioned.");
  }
  await db.delete(member).where(eq(member.id, row.id));
}

export async function createScimUser(
  organizationId: string,
  body: Record<string, unknown>,
): Promise<ScimUserRecord> {
  const email = emailOf(body);
  const displayName = displayOf(body, email);
  const active = readActive(body.active, true);
  const externalId =
    typeof body.externalId === "string" ? body.externalId.slice(0, 120) : null;
  try {
    const [taken] = await db
      .select({ id: scimUser.id })
      .from(scimUser)
      .where(
        and(
          eq(scimUser.organizationId, organizationId),
          eq(scimUser.userName, email),
        ),
      )
      .limit(1);
    if (taken) {
      throw new ScimFailure(
        409,
        "That userName is already taken.",
        "uniqueness",
      );
    }
    const userId = await ensureAccount(email, displayName);
    const memberId = active
      ? await ensureMember(organizationId, userId, email)
      : null;
    const [row] = await db
      .insert(scimUser)
      .values({
        id: crypto.randomUUID(),
        organizationId,
        userId,
        memberId,
        externalId,
        userName: email,
        displayName,
        active,
      })
      .returning();
    if (!row) throw new ScimFailure(500, "Couldn't create the user.");
    return asRecord(row);
  } catch (error) {
    if (error instanceof ScimFailure) throw error;
    if (error instanceof HttpError) {
      throw new ScimFailure(error.status, error.message);
    }
    return missing(error);
  }
}

export async function replaceScimUser(
  organizationId: string,
  id: string,
  body: Record<string, unknown>,
): Promise<ScimUserRecord> {
  const current = await getScimUser(organizationId, id);
  const email = body.userName ? emailOf(body) : current.userName;
  const displayName = displayOf(body, email);
  const active = readActive(body.active, current.active);
  return setScimUser(organizationId, id, { email, displayName, active });
}

export async function setScimUser(
  organizationId: string,
  id: string,
  next: { email: string; displayName: string; active: boolean },
): Promise<ScimUserRecord> {
  try {
    const [row] = await db
      .select()
      .from(scimUser)
      .where(
        and(eq(scimUser.organizationId, organizationId), eq(scimUser.id, id)),
      )
      .limit(1);
    if (!row) throw new ScimFailure(404, "User not found.");
    if (next.active) {
      await ensureMember(organizationId, row.userId, next.email);
    } else {
      await dropMember(organizationId, row.userId);
    }
    const [updated] = await db
      .update(scimUser)
      .set({
        userName: next.email,
        displayName: next.displayName,
        active: next.active,
        updatedAt: new Date(),
      })
      .where(eq(scimUser.id, id))
      .returning();
    if (!updated) throw new ScimFailure(404, "User not found.");
    return asRecord(updated);
  } catch (error) {
    if (error instanceof ScimFailure) throw error;
    if (error instanceof HttpError) {
      throw new ScimFailure(error.status, error.message);
    }
    return missing(error);
  }
}

export async function deleteScimUser(
  organizationId: string,
  id: string,
): Promise<void> {
  try {
    const [row] = await db
      .select()
      .from(scimUser)
      .where(
        and(eq(scimUser.organizationId, organizationId), eq(scimUser.id, id)),
      )
      .limit(1);
    if (!row) throw new ScimFailure(404, "User not found.");
    await dropMember(organizationId, row.userId);
    await db.delete(scimUser).where(eq(scimUser.id, id));
  } catch (error) {
    if (error instanceof ScimFailure) throw error;
    await missing(error);
  }
}
