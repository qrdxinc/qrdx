import type { ApiKeyView } from "@/lib/api-keys/service";
import type { OAuthAppView } from "@/lib/oauth-apps/service";
import { daysAgo, SAMPLE_VIEWER } from "../../_components/loading-samples";

/**
 * Samples for API keys & apps' loading.tsx files: the docs' workspace's
 * two keys and its one OAuth app. Never shown, only measured.
 */

const key = (
  id: string,
  name: string,
  start: string,
  scopes: ApiKeyView["scopes"],
  lastUsed: number,
  created: number,
): ApiKeyView => ({
  id,
  name,
  start,
  scopes,
  createdAt: daysAgo(created),
  lastUsedAt: daysAgo(lastUsed),
  expiresAt: null,
  expired: false,
  creator: { id: SAMPLE_VIEWER.id, name: SAMPLE_VIEWER.name },
  mine: true,
  canRevoke: true,
});

export const SAMPLE_KEYS: ApiKeyView[] = [
  key(
    "sample-key-site",
    "Website integration",
    "qrdx_h7Kq2m",
    ["codes:read", "codes:write"],
    1,
    70,
  ),
  key(
    "sample-key-reports",
    "Reporting (read only)",
    "qrdx_Zp4Wn8",
    ["codes:read", "themes:read", "profile:read"],
    9,
    22,
  ),
];

export const SAMPLE_APP: OAuthAppView = {
  id: "sample-app",
  name: "Harbor Lane Orders",
  description: "Adds a QR code to every online order receipt.",
  clientId: "qrdx_app_harborlaneorders",
  logoUrl: null,
  websiteUrl: "https://harborlane.example",
  redirectUris: ["https://orders.harborlane.example/oauth/callback"],
  scopes: ["profile:read", "codes:read", "codes:write"],
  pkceRequired: true,
  verified: false,
  active: true,
  createdAt: daysAgo(20),
  updatedAt: daysAgo(20),
  secretRotatedAt: null,
  userCount: 3,
};
