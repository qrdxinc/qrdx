import { IntegrationApiError, providerRequest } from "../../core/http-client";

const PROVIDER = { slug: "salesforce", name: "Salesforce" };
/** Salesforce composite sObject collections take 200 records. */
export const SALESFORCE_BATCH_SIZE = 200;
export const SALESFORCE_API_VERSION = "v62.0";
export const SALESFORCE_REVOKE_URL =
  "https://login.salesforce.com/services/oauth2/revoke";

const INSTANCE =
  /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.(?:salesforce|force|cloudforce)\.com$/i;

/** A lead's fields by Salesforce API name; Email is always there. */
export type SalesforceLeadFields = Record<string, string> & { Email: string };

export interface SalesforceTaskInput {
  Subject: string;
  Description: string;
  Status: "Completed";
  Priority: "Normal";
  ActivityDate: string;
}

export interface SalesforceQueryResult<T> {
  totalSize: number;
  done: boolean;
  records: T[];
}

export interface SalesforceSaveResult {
  id?: string;
  success: boolean;
  errors?: Array<{ statusCode?: string; message?: string }>;
}

/** Keep Salesforce's errorCode; its messages can quote what was sent. */
const describeSalesforceError = (body: unknown) => {
  const first = Array.isArray(body) ? body[0] : body;
  const code =
    first && typeof first === "object"
      ? (first as { errorCode?: unknown }).errorCode
      : undefined;
  return typeof code === "string" ? `request failed (${code}).` : undefined;
};

/**
 * The instance URL from the token response, or null when it isn't a
 * Salesforce host. Every later call goes there.
 */
export function parseSalesforceInstanceUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const origin = url.origin;
    return INSTANCE.test(origin) ? origin : null;
  } catch {
    return null;
  }
}

/** Escape a SOQL string literal. */
export function soqlString(value: string): string {
  return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

/**
 * Salesforce REST API with an OAuth token, on the org's instance URL.
 */
export class SalesforceClient {
  private readonly accessToken: string;
  private readonly baseUrl: string;

  constructor(accessToken: string, instanceUrl: string) {
    const origin = parseSalesforceInstanceUrl(instanceUrl);
    if (!origin) {
      throw new IntegrationApiError({
        provider: PROVIDER.slug,
        status: 401,
        code: "unauthorized",
        message: "Salesforce account address is invalid. Reconnect Salesforce.",
      });
    }
    if (!accessToken) {
      throw new IntegrationApiError({
        provider: PROVIDER.slug,
        status: 401,
        code: "unauthorized",
        message: "Connect Salesforce first.",
      });
    }
    this.accessToken = accessToken;
    this.baseUrl = `${origin}/services/data/${SALESFORCE_API_VERSION}`;
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
  }

  query<T>(soql: string): Promise<SalesforceQueryResult<T>> {
    const url = `${this.baseUrl}/query?q=${encodeURIComponent(soql)}`;
    return providerRequest<SalesforceQueryResult<T>>(PROVIDER, url, {
      method: "GET",
      headers: this.headers(),
      describeError: describeSalesforceError,
    });
  }

  /** Lead Ids keyed by lowercased email, for the emails given. */
  async findLeadsByEmail(emails: string[]): Promise<Map<string, string>> {
    const found = new Map<string, string>();
    if (emails.length === 0) return found;
    if (emails.length > SALESFORCE_BATCH_SIZE) {
      throw new RangeError(`At most ${SALESFORCE_BATCH_SIZE} emails per query`);
    }
    const list = emails.map(soqlString).join(",");
    const result = await this.query<{ Id: string; Email: string | null }>(
      `SELECT Id, Email FROM Lead WHERE Email IN (${list})`
    );
    for (const record of result.records) {
      if (record.Email) found.set(record.Email.toLowerCase(), record.Id);
    }
    return found;
  }

  createLeads(leads: SalesforceLeadFields[]): Promise<SalesforceSaveResult[]> {
    return this.saveCollection("POST", leads);
  }

  updateLeads(
    leads: Array<SalesforceLeadFields & { Id: string }>
  ): Promise<SalesforceSaveResult[]> {
    return this.saveCollection("PATCH", leads);
  }

  createTasks(tasks: SalesforceTaskInput[]): Promise<SalesforceSaveResult[]> {
    return this.saveCollection("POST", tasks, "Task");
  }

  private async saveCollection(
    method: "POST" | "PATCH",
    records: object[],
    type: "Lead" | "Task" = "Lead"
  ): Promise<SalesforceSaveResult[]> {
    if (records.length === 0) return [];
    if (records.length > SALESFORCE_BATCH_SIZE) {
      throw new RangeError(`At most ${SALESFORCE_BATCH_SIZE} records per call`);
    }
    const body = await providerRequest<SalesforceSaveResult[]>(
      PROVIDER,
      `${this.baseUrl}/composite/sobjects`,
      {
        method,
        headers: this.headers(),
        body: JSON.stringify({
          allOrNone: false,
          records: records.map((record) => ({
            attributes: { type },
            ...record,
          })),
        }),
        describeError: describeSalesforceError,
      }
    );
    if (!Array.isArray(body) || body.length !== records.length) {
      throw new IntegrationApiError({
        provider: PROVIDER.slug,
        status: 200,
        code: "server",
        message: "Salesforce sent an answer QRdx didn't expect.",
      });
    }
    return body;
  }
}

export function createSalesforceClient(
  accessToken: string,
  instanceUrl: string
): SalesforceClient {
  return new SalesforceClient(accessToken, instanceUrl);
}

/** Revokes the refresh token (or the access token when there is none). */
export async function revokeSalesforceToken(token: string): Promise<void> {
  if (!token) {
    throw new IntegrationApiError({
      provider: PROVIDER.slug,
      status: 400,
      code: "bad_request",
      message: "Salesforce token is missing.",
    });
  }
  await providerRequest(PROVIDER, SALESFORCE_REVOKE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }).toString(),
    ignoreBody: true,
  });
}
