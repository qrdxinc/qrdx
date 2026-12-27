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
  SALESFORCE_BATCH_SIZE,
  type SalesforceClient,
  type SalesforceLeadFields,
  type SalesforceSaveResult,
  type SalesforceTaskInput,
} from "./client";

/** Standard lead fields offered in the mapping UI. */
export const SALESFORCE_TARGETS: SinkTarget[] = [
  { id: EMAIL_TARGET, label: "Email", types: ["email"] },
  {
    id: FULL_NAME_TARGET,
    label: "Full name (first + last)",
    hints: /^(full\s*)?name$|^your name|^name\b/i,
  },
  { id: "FirstName", label: "First name", hints: /first\s*name|given/i },
  { id: "LastName", label: "Last name", hints: /last\s*name|surname|family/i },
  { id: "Phone", label: "Phone", types: ["phone"] },
  {
    id: "Company",
    label: "Company",
    hints: /company|organi[sz]ation|business/i,
  },
  { id: "Title", label: "Title", hints: /job|role|position/i },
  { id: "Website", label: "Website", hints: /website|\burl\b|site/i },
  { id: "City", label: "City", hints: /\bcity\b|town/i },
  { id: "State", label: "State/Province", hints: /\bstate\b|province/i },
  { id: "Country", label: "Country", hints: /country/i },
  { id: "PostalCode", label: "Postal code", hints: /zip|postal|post\s*code/i },
  {
    id: "Description",
    label: "Description",
    hints: /message|comment|question|note/i,
  },
];

const NAMES = { first: "FirstName", last: "LastName" };

const LEAD_LENGTHS: Record<string, number> = {
  Email: 80,
  FirstName: 40,
  LastName: 80,
  Phone: 40,
  Company: 255,
  Title: 128,
  Website: 255,
  City: 40,
  State: 80,
  Country: 80,
  PostalCode: 20,
  Description: 32_000,
};

const cut = (value: string, max: number) =>
  value.length <= max ? value : Array.from(value).slice(0, max).join("");

/** Salesforce requires LastName and Company on every new lead. */
export function withRequiredLeadFields(
  lead: SalesforceLeadFields
): SalesforceLeadFields {
  const last =
    lead.LastName || lead.FirstName || lead.Email.split("@")[0] || lead.Email;
  return {
    ...lead,
    LastName: cut(last, LEAD_LENGTHS.LastName),
    Company: cut(lead.Company || "Unknown", LEAD_LENGTHS.Company),
  };
}

/** One lead per email (latest answer wins). */
export function salesforceLeads(
  responses: SinkFormResponse[],
  settings: ResponseSinkSettings
): { leads: SalesforceLeadFields[]; skipped: number } {
  const leads: SalesforceLeadFields[] = [];
  let skipped = 0;
  for (const response of responses) {
    if (!isPageIncluded(settings, response.pageId)) {
      skipped++;
      continue;
    }
    const mapping = mappingFor(response, settings, SALESFORCE_TARGETS);
    const mapped = mappedValues(response, mapping, NAMES);
    if (!mapped || mapped.email.length > LEAD_LENGTHS.Email) {
      skipped++;
      continue;
    }
    const fields: SalesforceLeadFields = { Email: mapped.email };
    for (const [field, value] of Object.entries(mapped.values)) {
      const max = LEAD_LENGTHS[field];
      if (max && field !== "Email") fields[field] = cut(value, max);
    }
    leads.push(fields);
  }
  const unique = dedupeLatest(leads, (lead) => lead.Email);
  return { leads: unique, skipped: skipped + leads.length - unique.length };
}

function countSaves(results: SalesforceSaveResult[]): {
  delivered: number;
  skipped: number;
} {
  let delivered = 0;
  let skipped = 0;
  for (const result of results) {
    if (result.success) delivered++;
    else skipped++;
  }
  return { delivered, skipped };
}

/**
 * Upserts the responses' leads by email: look up, then update or create.
 * A retry is safe: the same email updates the same lead.
 */
export async function upsertResponsesToSalesforce(
  client: SalesforceClient,
  settings: ResponseSinkSettings,
  responses: SinkFormResponse[]
): Promise<SinkDeliveryResult> {
  const { leads, skipped: leftOut } = salesforceLeads(responses, settings);
  let delivered = 0;
  let skipped = leftOut;
  for (let start = 0; start < leads.length; start += SALESFORCE_BATCH_SIZE) {
    const chunk = leads.slice(start, start + SALESFORCE_BATCH_SIZE);
    const existing = await client.findLeadsByEmail(
      chunk.map((lead) => lead.Email)
    );
    const toUpdate: Array<SalesforceLeadFields & { Id: string }> = [];
    const toCreate: SalesforceLeadFields[] = [];
    for (const lead of chunk) {
      const id = existing.get(lead.Email);
      if (id) toUpdate.push({ ...lead, Id: id });
      else toCreate.push(withRequiredLeadFields(lead));
    }
    if (toUpdate.length > 0) {
      const outcome = countSaves(await client.updateLeads(toUpdate));
      delivered += outcome.delivered;
      skipped += outcome.skipped;
    }
    if (toCreate.length > 0) {
      const outcome = countSaves(await client.createLeads(toCreate));
      delivered += outcome.delivered;
      skipped += outcome.skipped;
    }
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

/** One scan as a completed Task. No visitor identity is included. */
export function scanTask(scan: SinkScan): SalesforceTaskInput {
  const title = scan.code.title?.trim() || scan.code.slug;
  const source = scan.source === "nfc" ? "NFC tap" : "QR scan";
  const place = [scan.city, scan.country].filter(Boolean).join(", ");
  const device = [scan.deviceType, scan.os, scan.browser]
    .filter(Boolean)
    .join(" / ");
  const lines = [
    `Code: ${title} (${scan.code.slug})`,
    `Source: ${source}`,
    place ? `Place: ${place}` : null,
    device ? `Device: ${device}` : null,
    scan.referer ? `Referrer: ${scan.referer}` : null,
    scan.variant ? `Variant: ${scan.variant}` : null,
    `Scan id: ${scan.id}`,
  ].filter((line): line is string => Boolean(line));
  return {
    Subject: cut(`QRdx scan: ${title}`, 255),
    Description: lines.join("\n"),
    Status: "Completed",
    Priority: "Normal",
    ActivityDate: scan.scannedAt.slice(0, 10),
  };
}

/** Creates one completed Task per scan. */
export async function sendScansToSalesforce(
  client: SalesforceClient,
  scans: SinkScan[]
): Promise<SinkDeliveryResult> {
  const unique = dedupeLatest(scans, (scan) => scan.id);
  let delivered = 0;
  let skipped = scans.length - unique.length;
  for (let start = 0; start < unique.length; start += SALESFORCE_BATCH_SIZE) {
    const chunk = unique.slice(start, start + SALESFORCE_BATCH_SIZE);
    const outcome = countSaves(await client.createTasks(chunk.map(scanTask)));
    delivered += outcome.delivered;
    skipped += outcome.skipped;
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
