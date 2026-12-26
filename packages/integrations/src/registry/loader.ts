import { CANONICAL_ORIGIN } from "@repo/config";
import { bitlyIntegration } from "../integrations/bitly/config";
import { calcomIntegration } from "../integrations/calcom/config";
import { calendlyIntegration } from "../integrations/calendly/config";
import { dropboxIntegration } from "../integrations/dropbox/config";
import { dubIntegration } from "../integrations/dub/config";
import { googleDriveIntegration } from "../integrations/google-drive/config";
import { googleSheetsIntegration } from "../integrations/google-sheets/config";
import { hubspotIntegration } from "../integrations/hubspot/config";
import { klaviyoIntegration } from "../integrations/klaviyo/config";
import { mailchimpIntegration } from "../integrations/mailchimp/config";
import { marketoIntegration } from "../integrations/marketo/config";
import { notionIntegration } from "../integrations/notion/config";
import { oneDriveIntegration } from "../integrations/onedrive/config";
import { pipedriveIntegration } from "../integrations/pipedrive/config";
import { rebrandlyIntegration } from "../integrations/rebrandly/config";
import { salesforceIntegration } from "../integrations/salesforce/config";
import { segmentIntegration } from "../integrations/segment/config";
import { shopifyIntegration } from "../integrations/shopify/config";
import { shortIoIntegration } from "../integrations/short-io/config";
import { slackIntegration } from "../integrations/slack/config";
import { spotifyIntegration } from "../integrations/spotify/config";
import { stripeIntegration } from "../integrations/stripe/config";
import { uniqodeIntegration } from "../integrations/uniqode/config";
import { youtubeIntegration } from "../integrations/youtube/config";
import { zohoCrmIntegration } from "../integrations/zoho-crm/config";
import { getIntegrationRegistry } from "./index";
import type { IntegrationConfig } from "./types";

/**
 * Load integration configuration with environment credentials
 */
function loadIntegrationConfig(
  slug: string,
  envVars: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }
): IntegrationConfig | null {
  const registry = getIntegrationRegistry();
  const definition = registry.get(slug);

  if (!definition) {
    return null;
  }

  return {
    ...definition,
    clientId: envVars.clientId,
    clientSecret: envVars.clientSecret,
    redirectUri: envVars.redirectUri,
    supportsRefresh: true, // Default to true for OAuth providers
  };
}

/**
 * Register all available integrations with the registry
 */
export function registerAllIntegrations(): void {
  const registry = getIntegrationRegistry();

  // Register Dub
  registry.register(dubIntegration);

  // Register Google Drive
  registry.register(googleDriveIntegration);

  // Short-link providers
  registry.register(bitlyIntegration);
  registry.register(rebrandlyIntegration);
  registry.register(shortIoIntegration);

  // Import sources (Codes → Import only)
  registry.register(uniqodeIntegration);

  // File and page pickers
  registry.register(dropboxIntegration);
  registry.register(oneDriveIntegration);
  registry.register(notionIntegration);

  // Content sources
  registry.register(stripeIntegration);
  registry.register(calcomIntegration);
  registry.register(calendlyIntegration);
  registry.register(shopifyIntegration);
  registry.register(youtubeIntegration);
  registry.register(spotifyIntegration);

  // Data out
  registry.register(googleSheetsIntegration);
  registry.register(slackIntegration);
  registry.register(hubspotIntegration);
  registry.register(klaviyoIntegration);
  registry.register(mailchimpIntegration);
  registry.register(pipedriveIntegration);
  registry.register(segmentIntegration);
  registry.register(zohoCrmIntegration);
  registry.register(salesforceIntegration);
  registry.register(marketoIntegration);
}

/**
 * Origin OAuth callbacks are built on, matching apps/app `baseUrl`:
 * localhost in development, else the app URL. Never
 * VERCEL_PROJECT_PRODUCTION_URL, which can name a customer's custom domain
 * (@repo/config resolveBaseUrl).
 */
export function getIntegrationRedirectOrigin(): string {
  if (process.env.NODE_ENV === "development") return "http://localhost:3000";
  const origin = process.env.NEXT_PUBLIC_APP_URL || CANONICAL_ORIGIN;
  return origin.replace(/\/+$/, "");
}

/** `<origin>/api/integrations/<slug>/callback` */
export function getIntegrationRedirectUri(slug: string): string {
  return `${getIntegrationRedirectOrigin()}/api/integrations/${slug}/callback`;
}

/** Environment variable names for an OAuth integration's app credentials. */
export interface IntegrationEnvVars {
  clientId: string;
  clientSecret: string;
  /** Without it, the callback is built from the app origin (getIntegrationRedirectUri). */
  redirectUri?: string;
}

/**
 * The OAuth integrations' credential variables, by slug. API-key ("api_key")
 * and no-connection ("none") integrations need none.
 */
export const INTEGRATION_ENV_VARS: Record<string, IntegrationEnvVars> = {
  bitly: { clientId: "BITLY_CLIENT_ID", clientSecret: "BITLY_CLIENT_SECRET" },
  dropbox: {
    clientId: "DROPBOX_CLIENT_ID",
    clientSecret: "DROPBOX_CLIENT_SECRET",
  },
  onedrive: {
    clientId: "MICROSOFT_CLIENT_ID",
    clientSecret: "MICROSOFT_CLIENT_SECRET",
  },
  notion: {
    clientId: "NOTION_CLIENT_ID",
    clientSecret: "NOTION_CLIENT_SECRET",
  },
  dub: {
    clientId: "DUB_CLIENT_ID",
    clientSecret: "DUB_CLIENT_SECRET",
    redirectUri: "DUB_REDIRECT_URI",
  },
  "google-drive": {
    clientId: "GOOGLE_CLIENT_ID",
    clientSecret: "GOOGLE_CLIENT_SECRET",
    redirectUri: "GOOGLE_DRIVE_REDIRECT_URI",
  },
  // Same Google OAuth client as Drive/sign-in, its own grant and callback
  "google-sheets": {
    clientId: "GOOGLE_CLIENT_ID",
    clientSecret: "GOOGLE_CLIENT_SECRET",
  },
  calendly: {
    clientId: "CALENDLY_CLIENT_ID",
    clientSecret: "CALENDLY_CLIENT_SECRET",
  },
  slack: { clientId: "SLACK_CLIENT_ID", clientSecret: "SLACK_CLIENT_SECRET" },
  hubspot: {
    clientId: "HUBSPOT_CLIENT_ID",
    clientSecret: "HUBSPOT_CLIENT_SECRET",
  },
  klaviyo: {
    clientId: "KLAVIYO_CLIENT_ID",
    clientSecret: "KLAVIYO_CLIENT_SECRET",
  },
  mailchimp: {
    clientId: "MAILCHIMP_CLIENT_ID",
    clientSecret: "MAILCHIMP_CLIENT_SECRET",
  },
  pipedrive: {
    clientId: "PIPEDRIVE_CLIENT_ID",
    clientSecret: "PIPEDRIVE_CLIENT_SECRET",
  },
  // A Server-based client with the same credentials in every data centre
  "zoho-crm": {
    clientId: "ZOHO_CLIENT_ID",
    clientSecret: "ZOHO_CLIENT_SECRET",
  },
  salesforce: {
    clientId: "SALESFORCE_CLIENT_ID",
    clientSecret: "SALESFORCE_CLIENT_SECRET",
  },
};

/**
 * Get integration config by slug with environment credentials
 */
export function getIntegrationConfigWithEnv(
  slug: string,
  env: Record<string, string | undefined>
): IntegrationConfig {
  // API-key-only integrations need no app credentials
  const definition = getIntegrationRegistry().get(slug);
  // "none": smart link parsers that never connect (YouTube, Spotify)
  if (definition?.type === "api_key" || definition?.type === "none") {
    return {
      ...definition,
      clientId: "",
      clientSecret: "",
      redirectUri: "",
      supportsRefresh: false,
    };
  }

  const mapping = INTEGRATION_ENV_VARS[slug];
  if (!mapping) {
    throw new Error(`Unknown integration: ${slug}`);
  }

  const clientId = env[mapping.clientId];
  const clientSecret = env[mapping.clientSecret];
  const redirectUri = mapping.redirectUri
    ? env[mapping.redirectUri]
    : getIntegrationRedirectUri(slug);

  if (!(clientId && clientSecret && redirectUri)) {
    const required = [
      mapping.clientId,
      mapping.clientSecret,
      mapping.redirectUri,
    ].filter(Boolean);
    throw new Error(
      `Missing environment variables for ${slug} integration. Required: ${required.join(", ")}`
    );
  }

  const config = loadIntegrationConfig(slug, {
    clientId,
    clientSecret,
    redirectUri,
  });

  if (!config) {
    throw new Error(`Integration config not found: ${slug}`);
  }

  return config;
}

/**
 * Initialize the registry and register all integrations
 */
export function initializeIntegrations(): void {
  registerAllIntegrations();
}
