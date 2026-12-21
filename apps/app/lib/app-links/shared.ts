// App links on a custom domain (custom_domain.app_links): the iOS and Android
// apps that may open the domain's short links. Pure and client-safe: the
// domains page, the server action and the two files the domain serves
// (app/(app)/dashboard/domains/_lib/host-routing.ts) read these rules.
//
// What it does: a phone with one of these apps installed opens the app when
// someone taps or scans a claimed link, without asking QRdx; without the
// app, the link opens in the browser and redirects as always.

import { z } from "zod";

export const APPLE_APP_SITE_ASSOCIATION_PATH =
  "/.well-known/apple-app-site-association";
export const ASSET_LINKS_PATH = "/.well-known/assetlinks.json";

export const MAX_APPS = 10;
export const MAX_FINGERPRINTS = 10;
export const MAX_PATHS = 20;

/** `<Team ID>.<bundle ID>`: Apple's 10-character team id, then the bundle id. */
const APPLE_APP_ID = /^[A-Z0-9]{10}\.[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*$/;
/** A Java-style package name with at least two parts. */
const ANDROID_PACKAGE = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;
/** A path pattern Apple matches: starts with "/", `*` and `?` wildcards. */
const PATH_PATTERN = /^\/[A-Za-z0-9\-._~!$&'()*+,;=:@%/?]*$/;

/** "AB:CD:…" (32 bytes) from any case, with or without colons. */
export function normalizeFingerprint(value: string): string | null {
  const hex = value.replace(/^SHA-?256:\s*/i, "").replace(/[\s:]/g, "");
  if (!/^[0-9A-Fa-f]{64}$/.test(hex)) return null;
  return hex.toUpperCase().match(/../g)?.join(":") ?? null;
}

const fingerprintSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizeFingerprint(value);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message: `${value.length > 20 ? `${value.slice(0, 20)}…` : value} isn't a SHA-256 certificate fingerprint (64 hex digits)`,
      });
      return z.NEVER;
    }
    return normalized;
  });

export const appLinksSchema = z
  .object({
    ios: z
      .object({
        appIds: z
          .array(
            z
              .string()
              .trim()
              .regex(
                APPLE_APP_ID,
                "Apple app IDs look like ABCDE12345.com.example.app (Team ID, then bundle ID)",
              ),
          )
          .max(MAX_APPS),
        paths: z
          .array(
            z
              .string()
              .trim()
              .max(200)
              .regex(PATH_PATTERN, 'Paths start with "/", such as /menu-*'),
          )
          .max(MAX_PATHS),
      })
      .nullable(),
    android: z
      .array(
        z.object({
          packageName: z
            .string()
            .trim()
            .max(255)
            .regex(
              ANDROID_PACKAGE,
              "Android package names look like com.example.app",
            ),
          fingerprints: z.array(fingerprintSchema).min(1).max(MAX_FINGERPRINTS),
        }),
      )
      .max(MAX_APPS),
  })
  .strict();

export type AppLinks = z.output<typeof appLinksSchema>;
export type AppLinksInput = z.input<typeof appLinksSchema>;

/** Settings with nothing in them are stored as null. */
export function normalizeAppLinks(
  value: AppLinks | null | undefined,
): AppLinks | null {
  if (!value) return null;
  const ios =
    value.ios && value.ios.appIds.length > 0
      ? {
          appIds: [...new Set(value.ios.appIds)],
          paths: [...new Set(value.ios.paths)],
        }
      : null;
  const android = value.android.map((app) => ({
    packageName: app.packageName,
    fingerprints: [...new Set(app.fingerprints)],
  }));
  return ios || android.length > 0 ? { ios, android } : null;
}

/** The stored column, or null when it's empty or broken (never throws). */
export function parseAppLinks(value: unknown): AppLinks | null {
  const parsed = appLinksSchema.safeParse(value);
  return parsed.success ? normalizeAppLinks(parsed.data) : null;
}

/**
 * Paths an app claims when the owner lists none: every short link, but not
 * the hosted pages, shared stats or the endpoints pages call.
 */
const DEFAULT_EXCLUDED = ["/p/*", "/stats/*", "/api/*", "/.well-known/*"];

/** /.well-known/apple-app-site-association, or null when no iOS app is set. */
export function appleAppSiteAssociation(links: AppLinks | null) {
  if (!links?.ios) return null;
  const components =
    links.ios.paths.length > 0
      ? links.ios.paths.map((path) => ({ "/": path }))
      : [
          ...DEFAULT_EXCLUDED.map((path) => ({ "/": path, exclude: true })),
          { "/": "/*" },
        ];
  return {
    applinks: {
      details: [{ appIDs: links.ios.appIds, components }],
    },
  };
}

/** /.well-known/assetlinks.json, or null when no Android app is set. */
export function assetLinks(links: AppLinks | null) {
  if (!links || links.android.length === 0) return null;
  return links.android.map((app) => ({
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: app.packageName,
      sha256_cert_fingerprints: app.fingerprints,
    },
  }));
}
