import {
  EMAIL_TARGET,
  FULL_NAME_TARGET,
  isPageIncluded,
  mappedValues,
  mappingFor,
  type ResponseSinkSettings,
  type SinkTarget,
} from "../../sinks/mapping";
import { cursorAfter, dedupeLatest } from "../../sinks/state";
import type {
  SinkDeliveryResult,
  SinkFormResponse,
  SinkScan,
} from "../../sinks/types";
import {
  MARKETO_BATCH_SIZE,
  type MarketoActivityInput,
  type MarketoClient,
  type MarketoLeadFields,
} from "./client";

/** Standard lead fields offered in the mapping UI, by Marketo REST name. */
export const MARKETO_TARGETS: SinkTarget[] = [
  { id: EMAIL_TARGET, label: "Email", types: ["email"] },
  {
    id: FULL_NAME_TARGET,
    label: "Full name (first + last)",
    hints: /^(full\s*)?name$|^your name|^name\b/i,
  },
  { id: "firstName", label: "First name", hints: /first\s*name|given/i },
  { id: "lastName", label: "Last name", hints: /last\s*name|surname|family/i },
  { id: "phone", label: "Phone", types: ["phone"] },
  {
    id: "company",
    label: "Company",
    hints: /company|organi[sz]ation|business/i,
  },
  { id: "title", label: "Job title", hints: /job|role|position/i },
  { id: "website", label: "Website", hints: /website|\burl\b|site/i },
  { id: "city", label: "City", hints: /\bcity\b|town/i },
  { id: "state", label: "State", hints: /\bstate\b|province/i },
  { id: "country", label: "Country", hints: /country/i },
  { id: "postalCode", label: "Postal code", hints: /zip|postal|post\s*code/i },
];

const NAMES = { first: "firstName", last: "lastName" };

/** Placeholder lead emails for scan activities, one per code. */
export function scanLeadEmail(codeId: string): string {
  const id = codeId.replace(/[^A-Za-z0-9]/g, "").slice(0, 48) || "code";
  return `scan-${id}@qrdx.invalid`;
}

/** One lead per email (latest answer wins). */
export function marketoLeads(
  responses: SinkFormResponse[],
  settings: ResponseSinkSettings
): { leads: MarketoLeadFields[]; skipped: number } {
  const leads: MarketoLeadFields[] = [];
  let skipped = 0;
  for (const response of responses) {
    if (!isPageIncluded(settings, response.pageId)) {
      skipped++;
      continue;
    }
    const mapping = mappingFor(response, settings, MARKETO_TARGETS);
    const mapped = mappedValues(response, mapping, NAMES);
    if (!mapped) {
      skipped++;
      continue;
    }
    leads.push({ email: mapped.email, ...mapped.values });
  }
  const unique = dedupeLatest(leads, (lead) => lead.email);
  return { leads: unique, skipped: skipped + leads.length - unique.length };
}

function countLeadResults(result: { result?: Array<{ status?: string }> }): {
  delivered: number;
  skipped: number;
} {
  let delivered = 0;
  let skipped = 0;
  for (const row of result.result ?? []) {
    if (row.status === "skipped") skipped++;
    else delivered++;
  }
  return { delivered, skipped };
}

/** Upserts the responses' leads by email. A retry updates the same lead. */
export async function upsertResponsesToMarketo(
  client: MarketoClient,
  settings: ResponseSinkSettings,
  responses: SinkFormResponse[]
): Promise<SinkDeliveryResult> {
  const { leads, skipped: leftOut } = marketoLeads(responses, settings);
  let delivered = 0;
  let skipped = leftOut;
  for (let start = 0; start < leads.length; start += MARKETO_BATCH_SIZE) {
    const chunk = leads.slice(start, start + MARKETO_BATCH_SIZE);
    const outcome = countLeadResults(await client.upsertLeads(chunk));
    delivered += outcome.delivered;
    skipped += outcome.skipped;
  }
  return {
    delivered,
    skipped,
    cursor: cursorAfter(responses, (response) => ({
      at: response.createdAt,
      id: response.id,
    })),
  };
}

export function scanActivity(
  scan: SinkScan,
  leadId: number,
  activityTypeId: number
): MarketoActivityInput {
  const title = scan.code.title?.trim() || scan.code.slug;
  return {
    leadId,
    activityDate: scan.scannedAt,
    activityTypeId,
    primaryAttributeValue: title.slice(0, 255),
    attributes: [
      { apiName: "qrdxScanId", value: scan.id },
      { apiName: "qrdxCodeSlug", value: scan.code.slug },
      {
        apiName: "qrdxSource",
        value: scan.source === "nfc" ? "nfc" : "qr",
      },
      ...(scan.country
        ? [{ apiName: "qrdxCountry", value: scan.country }]
        : []),
      ...(scan.city ? [{ apiName: "qrdxCity", value: scan.city }] : []),
      ...(scan.deviceType
        ? [{ apiName: "qrdxDevice", value: scan.deviceType }]
        : []),
    ],
  };
}

/**
 * Logs scans as custom activities on a placeholder lead per code. Needs
 * the activity type id the person created in Marketo.
 */
export async function sendScansToMarketo(
  client: MarketoClient,
  scans: SinkScan[],
  activityTypeId: number
): Promise<SinkDeliveryResult> {
  if (!Number.isInteger(activityTypeId) || activityTypeId <= 0) {
    return {
      delivered: 0,
      skipped: scans.length,
      cursor: cursorAfter(scans, (scan) => ({
        at: scan.scannedAt,
        id: scan.id,
      })),
    };
  }
  const unique = dedupeLatest(scans, (scan) => scan.id);
  const leadIds = new Map<string, number>();
  const activities: MarketoActivityInput[] = [];
  let skipped = scans.length - unique.length;
  for (const scan of unique) {
    const email = scanLeadEmail(scan.code.id);
    let leadId = leadIds.get(email);
    if (!leadId) {
      const upserted = await client.upsertLeads([
        {
          email,
          firstName: "QRdx",
          lastName: scan.code.slug.slice(0, 80) || "scan",
          company: "QRdx scans",
        },
      ]);
      leadId =
        upserted.result?.[0]?.id ??
        (await client.findLeadIdByEmail(email)) ??
        undefined;
      if (!leadId) {
        skipped++;
        continue;
      }
      leadIds.set(email, leadId);
    }
    activities.push(scanActivity(scan, leadId, activityTypeId));
  }
  let delivered = 0;
  for (let start = 0; start < activities.length; start += MARKETO_BATCH_SIZE) {
    const chunk = activities.slice(start, start + MARKETO_BATCH_SIZE);
    const result = await client.addActivities(chunk);
    if (result.success) delivered += chunk.length;
    else skipped += chunk.length;
  }
  return {
    delivered,
    skipped,
    cursor: cursorAfter(scans, (scan) => ({
      at: scan.scannedAt,
      id: scan.id,
    })),
  };
}
