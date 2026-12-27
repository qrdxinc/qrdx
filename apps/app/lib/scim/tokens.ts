import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { database as db, scimToken } from "@repo/database";
import { and, desc, eq, isNull } from "drizzle-orm";
import { isMissingTableError } from "@/lib/affiliates/missing-table";
import { HttpError } from "@/lib/error-response";
import { assertCan } from "@/lib/permissions-server";
import type { ActiveScope } from "@/lib/scope";
import type { ScimTokenView } from "./protocol";

export type { ScimTokenView };

const TOKEN_PREFIX = "qrdx_scim_";
const TOKEN_RANDOM = 32;
const START_LENGTH = 16;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function newToken(): { token: string; hash: string; start: string } {
  const token = `${TOKEN_PREFIX}${randomBytes(TOKEN_RANDOM).toString("base64url")}`;
  return { token, hash: hashToken(token), start: token.slice(0, START_LENGTH) };
}

async function missing(error: unknown): Promise<never> {
  if (isMissingTableError(error)) {
    throw new HttpError(
      503,
      "NOT_READY",
      "SCIM isn't available until the database schema is updated.",
    );
  }
  throw error;
}

export async function listScimTokens(
  scope: ActiveScope,
): Promise<ScimTokenView[]> {
  try {
    const rows = await db
      .select()
      .from(scimToken)
      .where(
        and(
          eq(scimToken.organizationId, scope.organizationId),
          isNull(scimToken.revokedAt),
        ),
      )
      .orderBy(desc(scimToken.createdAt));
    return rows.map((row) => ({
      id: row.id,
      start: row.start,
      createdAt: row.createdAt.toISOString(),
      lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    }));
  } catch (error) {
    return missing(error);
  }
}

export async function issueScimToken(
  scope: ActiveScope,
): Promise<{ token: string; view: ScimTokenView }> {
  assertCan(scope, "sso.manage");
  const generated = newToken();
  const now = new Date();
  try {
    await db
      .update(scimToken)
      .set({ revokedAt: now })
      .where(
        and(
          eq(scimToken.organizationId, scope.organizationId),
          isNull(scimToken.revokedAt),
        ),
      );
    const [row] = await db
      .insert(scimToken)
      .values({
        id: crypto.randomUUID(),
        organizationId: scope.organizationId,
        tokenHash: generated.hash,
        start: generated.start,
        createdBy: scope.userId,
      })
      .returning();
    if (!row) {
      throw new HttpError(500, "INTERNAL_ERROR", "Couldn't create the token.");
    }
    return {
      token: generated.token,
      view: {
        id: row.id,
        start: row.start,
        createdAt: row.createdAt.toISOString(),
        lastUsedAt: null,
      },
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    return missing(error);
  }
}

export async function revokeScimTokens(scope: ActiveScope): Promise<void> {
  assertCan(scope, "sso.manage");
  try {
    await db
      .update(scimToken)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(scimToken.organizationId, scope.organizationId),
          isNull(scimToken.revokedAt),
        ),
      );
  } catch (error) {
    await missing(error);
  }
}

export async function organizationForScimToken(
  token: string,
): Promise<string | null> {
  if (!token.startsWith(TOKEN_PREFIX) || token.length < 20) return null;
  try {
    const [row] = await db
      .select()
      .from(scimToken)
      .where(
        and(
          eq(scimToken.tokenHash, hashToken(token)),
          isNull(scimToken.revokedAt),
        ),
      )
      .limit(1);
    if (!row) return null;
    await db
      .update(scimToken)
      .set({ lastUsedAt: new Date() })
      .where(eq(scimToken.id, row.id));
    return row.organizationId;
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
}
