/** SCIM 2.0 JSON helpers (RFC 7643 / 7644). No database access. */

export const SCIM_CONTENT_TYPE = "application/scim+json";
export const USER_SCHEMA = "urn:ietf:params:scim:schemas:core:2.0:User";
export const GROUP_SCHEMA = "urn:ietf:params:scim:schemas:core:2.0:Group";
export const LIST_SCHEMA = "urn:ietf:params:scim:api:messages:2.0:ListResponse";
export const ERROR_SCHEMA = "urn:ietf:params:scim:api:messages:2.0:Error";
export const PATCH_SCHEMA = "urn:ietf:params:scim:api:messages:2.0:PatchOp";

const MAX_FILTER = 200;
const FILTER = /^(userName|displayName|id|externalId)\s+eq\s+"([^"]{1,200})"$/i;

export interface ScimTokenView {
  id: string;
  start: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface ScimFilter {
  attribute: "userName" | "displayName" | "id" | "externalId";
  value: string;
}

export function parseScimFilter(raw: string | null): ScimFilter | null {
  if (!raw) return null;
  const text = raw.trim();
  if (text.length === 0 || text.length > MAX_FILTER) return null;
  const match = FILTER.exec(text);
  if (!match) return null;
  const attribute = match[1].toLowerCase();
  const value = match[2];
  if (attribute === "username") return { attribute: "userName", value };
  if (attribute === "displayname") return { attribute: "displayName", value };
  if (attribute === "id") return { attribute: "id", value };
  if (attribute === "externalid") return { attribute: "externalId", value };
  return null;
}

export function scimError(
  status: number,
  detail: string,
  scimType?: string,
): Response {
  return new Response(
    JSON.stringify({
      schemas: [ERROR_SCHEMA],
      status: String(status),
      detail,
      ...(scimType ? { scimType } : {}),
    }),
    {
      status,
      headers: {
        "Content-Type": SCIM_CONTENT_TYPE,
        "Cache-Control": "no-store",
      },
    },
  );
}

export function scimJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": SCIM_CONTENT_TYPE,
      "Cache-Control": "no-store",
    },
  });
}

export function listResponse(
  resources: unknown[],
  total: number,
  startIndex: number,
): Record<string, unknown> {
  return {
    schemas: [LIST_SCHEMA],
    totalResults: total,
    startIndex,
    itemsPerPage: resources.length,
    Resources: resources,
  };
}

export function pageParams(url: URL): { startIndex: number; count: number } {
  const start = Number(url.searchParams.get("startIndex") ?? "1");
  const count = Number(url.searchParams.get("count") ?? "100");
  const startIndex =
    Number.isFinite(start) && start >= 1 ? Math.floor(start) : 1;
  const size =
    Number.isFinite(count) && count >= 0
      ? Math.min(Math.floor(count), 100)
      : 100;
  return { startIndex, count: size };
}

export interface ScimUserRecord {
  id: string;
  userName: string;
  displayName: string | null;
  externalId: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function userResource(
  row: ScimUserRecord,
  locationBase: string,
): Record<string, unknown> {
  return {
    schemas: [USER_SCHEMA],
    id: row.id,
    externalId: row.externalId ?? undefined,
    userName: row.userName,
    displayName: row.displayName ?? row.userName,
    active: row.active,
    emails: [{ value: row.userName, primary: true }],
    meta: {
      resourceType: "User",
      created: row.createdAt.toISOString(),
      lastModified: row.updatedAt.toISOString(),
      location: `${locationBase}/Users/${row.id}`,
    },
  };
}

export interface ScimGroupRecord {
  id: string;
  displayName: string;
  externalId: string | null;
  createdAt: Date;
  updatedAt: Date;
  members: { value: string; display: string }[];
}

export function groupResource(
  row: ScimGroupRecord,
  locationBase: string,
): Record<string, unknown> {
  return {
    schemas: [GROUP_SCHEMA],
    id: row.id,
    externalId: row.externalId ?? undefined,
    displayName: row.displayName,
    members: row.members,
    meta: {
      resourceType: "Group",
      created: row.createdAt.toISOString(),
      lastModified: row.updatedAt.toISOString(),
      location: `${locationBase}/Groups/${row.id}`,
    },
  };
}

export function readActive(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "True") return true;
  if (value === "false" || value === "False") return false;
  return fallback;
}

export function patchActive(body: unknown): boolean | null {
  if (!body || typeof body !== "object") return null;
  const operations = (body as { Operations?: unknown }).Operations;
  if (!Array.isArray(operations)) return null;
  for (const item of operations.slice(0, 20)) {
    if (!item || typeof item !== "object") continue;
    const op = item as { op?: unknown; path?: unknown; value?: unknown };
    const path = String(op.path ?? "").toLowerCase();
    const verb = String(op.op ?? "").toLowerCase();
    if (verb !== "replace" && verb !== "add") continue;
    if (path === "active") return readActive(op.value, true);
    if (
      !path &&
      op.value &&
      typeof op.value === "object" &&
      "active" in (op.value as object)
    ) {
      return readActive((op.value as { active: unknown }).active, true);
    }
  }
  return null;
}
