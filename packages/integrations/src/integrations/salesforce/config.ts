import type { IntegrationDefinition } from "../../registry/types";

/**
 * What QRdx asks Salesforce for: API access (leads and tasks) and a refresh
 * token. QRdx never reads other objects and never deletes a lead.
 */
export const SALESFORCE_SCOPES = ["api", "refresh_token", "offline_access"];

/** Salesforce leads from form responses, and scan Tasks (OAuth). */
export const salesforceIntegration: IntegrationDefinition = {
  slug: "salesforce",
  name: "Salesforce",
  description:
    "Create or update a Salesforce lead for every form response, and log each scan as a completed Task",
  logos: { light: "", dark: "" },
  category: ["crm"],
  type: "oauth",
  oauth: {
    authUrl: "https://login.salesforce.com/services/oauth2/authorize",
    tokenUrl: "https://login.salesforce.com/services/oauth2/token",
    scopes: SALESFORCE_SCOPES,
    // Salesforce's web-server flow documents PKCE as optional; state still applies.
    pkce: true,
    responseType: "code",
  },
  capabilities: [
    {
      kind: "event-sink",
      id: "salesforce-leads",
      label: "Form responses to leads",
      description:
        "Each new response creates a lead, or updates the lead with the same email, with the fields you map (email, name, company and phone are suggested).",
      surfaces: ["settings-detail"],
      requiresConnection: true,
      data: ["form-responses"],
      modes: ["sync"],
    },
    {
      kind: "event-sink",
      id: "salesforce-scans",
      label: "Scans as Tasks",
      description:
        "Each scan of the workspace's codes becomes a completed Task with the code, country, city, device and whether it was a QR scan or an NFC tap. No visitor identity is sent.",
      surfaces: ["settings-detail"],
      requiresConnection: true,
      data: ["scans"],
      modes: ["sync"],
    },
  ],
  features: [
    "Leads matched by email: no duplicate leads",
    "Field mapping with suggested defaults",
    "Scan attribution as completed Tasks, without visitor identity",
    "Batched, retried with backoff, last sync shown in settings",
  ],
  configurable: true,
  developedBy: "QRdx",
  website: "https://www.salesforce.com",
};
