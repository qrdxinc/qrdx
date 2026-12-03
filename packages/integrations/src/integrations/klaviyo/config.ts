import type { IntegrationDefinition } from "../../registry/types";

/**
 * What QRdx asks Klaviyo for: profiles read (the never-re-subscribe check)
 * and written (create or update), lists read (the list picker), and lists,
 * profiles and subscriptions written, which Bulk Subscribe Profiles requires
 * all three of. QRdx never creates or changes a list.
 */
export const KLAVIYO_SCOPES = [
  "profiles:read",
  "profiles:write",
  "lists:read",
  "lists:write",
  "subscriptions:write",
];

/** Klaviyo profiles from form responses (OAuth with PKCE). */
export const klaviyoIntegration: IntegrationDefinition = {
  slug: "klaviyo",
  name: "Klaviyo",
  description:
    "Create or update a Klaviyo profile for every form response on your hosted pages, and subscribe the people who consent to a list",
  // No logo file: the catalogue shows a neutral icon (catalog/entries/crm.ts).
  logos: { light: "", dark: "" },
  category: ["crm", "marketing"],
  type: "oauth",
  oauth: {
    // https://developers.klaviyo.com/en/docs/set_up_oauth
    authUrl: "https://www.klaviyo.com/oauth/authorize",
    tokenUrl: "https://a.klaviyo.com/oauth/token",
    scopes: KLAVIYO_SCOPES,
    // Klaviyo requires PKCE (S256) for every app.
    pkce: true,
    responseType: "code",
    // The token endpoint takes the client ID and secret as Basic auth.
    tokenAuth: "basic",
  },
  capabilities: [
    {
      kind: "event-sink",
      id: "klaviyo-profiles",
      label: "Form responses to profiles",
      description:
        "Each new response creates a profile, or updates the profile with the same email, with the questions you map. People who tick the consent checkbox are also subscribed to the list you pick.",
      surfaces: ["settings-detail"],
      requiresConnection: true,
      data: ["form-responses"],
      modes: ["sync"],
    },
  ],
  features: [
    "Profiles matched by email: no duplicate profiles",
    "Subscribed only with a ticked consent checkbox; the list's own opt-in setting applies",
    "Never re-subscribes people who unsubscribed",
    "Any question as a custom property, named by its label",
  ],
  configurable: true,
  developedBy: "QRdx",
  website: "https://www.klaviyo.com",
};
