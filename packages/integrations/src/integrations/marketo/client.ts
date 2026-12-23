import { IntegrationApiError, providerRequest } from "../../core/http-client";

const PROVIDER = { slug: "marketo", name: "Marketo" };
/** Marketo's syncLeads limit. */
export const MARKETO_BATCH_SIZE = 300;
const MUNCHKIN = /^[0-9]{3}-[A-Z]{3}-[0-9]{3}$/;

export interface MarketoCredentials {
  munchkinId: string;
  clientId: string;
  clientSecret: string;
}

export interface MarketoToken {
  accessToken: string;
  expiresAt: Date;
}

export type MarketoLeadFields = Record<string, string> & { email: string };

export interface MarketoSyncResult {
  requestId?: string;
  success: boolean;
  result?: Array<{
    id?: number;
    status?: string;
    reasons?: Array<{ code?: string; message?: string }>;
  }>;
  errors?: Array<{ code?: string; message?: string }>;
}

export interface MarketoActivityInput {
  leadId: number;
  activityDate: string;
  activityTypeId: number;
  primaryAttributeValue: string;
  attributes?: Array<{ apiName: string; value: string }>;
}

/** Keep Marketo's error code; its messages can quote what was sent. */
const describeMarketoError = (body: unknown) => {
  const errors =
    body && typeof body === "object"
      ? (body as { errors?: Array<{ code?: unknown }> }).errors
      : undefined;
  const code = errors?.[0]?.code;
  return typeof code === "string" || typeof code === "number"
    ? `request failed (${code}).`
    : undefined;
};

export function parseMunchkinId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim().toUpperCase();
  return MUNCHKIN.test(id) ? id : null;
}

export function marketoIdentityUrl(munchkinId: string): string {
  const id = parseMunchkinId(munchkinId);
  if (!id) {
    throw new IntegrationApiError({
      provider: PROVIDER.slug,
      status: 400,
      code: "bad_request",
      message: "Enter the Munchkin account ID, like 123-ABC-456.",
    });
  }
  return `https://${id.toLowerCase()}.mktorest.com`;
}

export function parseMarketoCredentials(
  value: unknown
): MarketoCredentials | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const munchkinId = parseMunchkinId(row.munchkinId);
  const clientId = typeof row.clientId === "string" ? row.clientId.trim() : "";
  const clientSecret =
    typeof row.clientSecret === "string" ? row.clientSecret.trim() : "";
  if (!(munchkinId && clientId && clientSecret)) return null;
  return { munchkinId, clientId, clientSecret };
}

/** Client-credentials token for a LaunchPoint custom service. */
export async function mintMarketoToken(
  credentials: MarketoCredentials
): Promise<MarketoToken> {
  const parsed = parseMarketoCredentials(credentials);
  if (!parsed) {
    throw new IntegrationApiError({
      provider: PROVIDER.slug,
      status: 400,
      code: "bad_request",
      message: "Enter the Munchkin ID, client ID and client secret.",
    });
  }
  const origin = marketoIdentityUrl(parsed.munchkinId);
  const url = new URL("/identity/oauth/token", origin);
  url.searchParams.set("grant_type", "client_credentials");
  url.searchParams.set("client_id", parsed.clientId);
  url.searchParams.set("client_secret", parsed.clientSecret);
  const body = await providerRequest<{
    access_token?: string;
    expires_in?: number;
  }>(PROVIDER, url.href, {
    method: "GET",
    headers: { Accept: "application/json" },
    describeError: describeMarketoError,
  });
  if (!body.access_token) {
    throw new IntegrationApiError({
      provider: PROVIDER.slug,
      status: 401,
      code: "unauthorized",
      message: "Marketo rejected the saved credentials. Reconnect the account.",
    });
  }
  const ttl = typeof body.expires_in === "number" ? body.expires_in : 3600;
  return {
    accessToken: body.access_token,
    expiresAt: new Date(Date.now() + Math.max(60, ttl - 60) * 1000),
  };
}

/**
 * Marketo REST API with a minted access token.
 */
export class MarketoClient {
  private readonly accessToken: string;
  private readonly restUrl: string;

  constructor(accessToken: string, munchkinId: string) {
    if (!accessToken) {
      throw new IntegrationApiError({
        provider: PROVIDER.slug,
        status: 401,
        code: "unauthorized",
        message: "Connect Marketo first.",
      });
    }
    this.accessToken = accessToken;
    this.restUrl = `${marketoIdentityUrl(munchkinId)}/rest`;
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
  }

  /** Confirms the token can read leads. */
  async ping(): Promise<void> {
    await providerRequest(PROVIDER, `${this.restUrl}/v1/leads/describe.json`, {
      method: "GET",
      headers: this.headers(),
      describeError: describeMarketoError,
    });
  }

  async upsertLeads(leads: MarketoLeadFields[]): Promise<MarketoSyncResult> {
    if (leads.length > MARKETO_BATCH_SIZE) {
      throw new RangeError(`At most ${MARKETO_BATCH_SIZE} leads per call`);
    }
    const body = await providerRequest<MarketoSyncResult>(
      PROVIDER,
      `${this.restUrl}/v1/leads.json`,
      {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          action: "createOrUpdate",
          lookupField: "email",
          input: leads,
        }),
        describeError: describeMarketoError,
      }
    );
    if (!body.success) {
      throw new IntegrationApiError({
        provider: PROVIDER.slug,
        status: 400,
        code: "bad_request",
        message: "Marketo rejected the request.",
        body,
        detail: describeMarketoError(body),
      });
    }
    return body;
  }

  async findLeadIdByEmail(email: string): Promise<number | null> {
    const url = new URL(`${this.restUrl}/v1/leads.json`);
    url.searchParams.set("filterType", "email");
    url.searchParams.set("filterValues", email);
    const body = await providerRequest<{
      success?: boolean;
      result?: Array<{ id?: number }>;
    }>(PROVIDER, url.href, {
      method: "GET",
      headers: this.headers(),
      describeError: describeMarketoError,
    });
    const id = body.result?.[0]?.id;
    return typeof id === "number" ? id : null;
  }

  async addActivities(
    input: MarketoActivityInput[]
  ): Promise<MarketoSyncResult> {
    if (input.length > MARKETO_BATCH_SIZE) {
      throw new RangeError(`At most ${MARKETO_BATCH_SIZE} activities per call`);
    }
    return await providerRequest<MarketoSyncResult>(
      PROVIDER,
      `${this.restUrl}/v1/activities/external.json`,
      {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ input }),
        describeError: describeMarketoError,
      }
    );
  }
}

export function createMarketoClient(
  accessToken: string,
  munchkinId: string
): MarketoClient {
  return new MarketoClient(accessToken, munchkinId);
}

/** Checks pasted credentials by minting a token and describing leads. */
export async function verifyMarketoCredentials(
  credentials: MarketoCredentials
): Promise<{ accessToken: string; expiresAt: Date; munchkinId: string }> {
  const parsed = parseMarketoCredentials(credentials);
  if (!parsed) {
    throw new IntegrationApiError({
      provider: PROVIDER.slug,
      status: 400,
      code: "bad_request",
      message: "Enter the Munchkin ID, client ID and client secret.",
    });
  }
  const token = await mintMarketoToken(parsed);
  await createMarketoClient(token.accessToken, parsed.munchkinId).ping();
  return {
    accessToken: token.accessToken,
    expiresAt: token.expiresAt,
    munchkinId: parsed.munchkinId,
  };
}
