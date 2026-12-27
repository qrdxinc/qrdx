import type { IntegrationDefinition } from "../../registry/types";

/**
 * Marketo: a LaunchPoint custom service (client credentials), no OAuth app
 * on QRdx's side. Form responses upsert leads; scans become custom
 * activities when the person names an activity type.
 */
export const marketoIntegration: IntegrationDefinition = {
  slug: "marketo",
  name: "Marketo",
  description:
    "Create or update a Marketo lead for every form response, and log scans as custom activities",
  logos: { light: "", dark: "" },
  category: ["crm", "marketing"],
  type: "api_key",
  apiKey: {
    label: "Client secret",
    placeholder: "Paste the custom service's client secret",
    helpUrl:
      "https://experienceleague.adobe.com/en/docs/marketo/using/product-docs/administration/additional-integrations/create-a-custom-service-for-use-with-rest-api",
    helpText:
      "In Marketo, open Admin → LaunchPoint, create a custom service, then copy its client secret. QRdx also asks for the Munchkin account ID and client ID.",
    check: "provider",
  },
  capabilities: [
    {
      kind: "event-sink",
      id: "marketo-leads",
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
      id: "marketo-scans",
      label: "Scans as custom activities",
      description:
        "Each scan of the workspace's codes becomes a custom activity on a placeholder lead named by the code, with country, city, device and whether it was a QR scan or an NFC tap.",
      surfaces: ["settings-detail"],
      requiresConnection: true,
      data: ["scans"],
      modes: ["sync"],
    },
  ],
  features: [
    "Leads matched by email: no duplicate leads",
    "Field mapping with suggested defaults",
    "Scan attribution as custom activities, without visitor identity",
    "Batched, retried with backoff, last sync shown in settings",
  ],
  configurable: true,
  developedBy: "QRdx",
  website: "https://business.adobe.com/products/marketo/adobe-marketo.html",
};
