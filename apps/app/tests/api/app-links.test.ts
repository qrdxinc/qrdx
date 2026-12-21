// App links on custom domains (lib/app-links): the settings' rules, and the
// two files a verified domain serves from them (host-routing.ts). Each test
// uses its own domain: the lookups are cached per domain for a minute.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);

const { routeCustomDomain } = await import(
  "@/app/(app)/dashboard/domains/_lib/host-routing"
);
const {
  appLinksSchema,
  normalizeAppLinks,
  normalizeFingerprint,
  parseAppLinks,
} = await import("@/lib/app-links/shared");

const FINGERPRINT =
  "14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5";
const AASA = "/.well-known/apple-app-site-association";
const ASSET_LINKS = "/.well-known/assetlinks.json";

let next = 0;
/** A verified domain with these app links; returns its host. */
function domain(appLinks: unknown, verified = true): string {
  next += 1;
  const hostname = `links${next}.brand.com`;
  fakeDb.seed("customDomain", [
    { id: `dom_${next}`, hostname, verified, appLinks },
  ]);
  return hostname;
}

const get = (path: string, host: string) =>
  routeCustomDomain(
    new NextRequest(new URL(path, `https://${host}`), { headers: { host } }),
  );

beforeEach(() => {
  fakeDb.resetAll();
});

describe("app link settings", () => {
  it("takes Apple app IDs, package names and fingerprints in their usual forms", () => {
    const parsed = appLinksSchema.parse({
      ios: { appIds: ["ABCDE12345.com.brand.app"], paths: [] },
      android: [
        {
          packageName: "com.brand.app",
          fingerprints: [FINGERPRINT.replaceAll(":", "").toLowerCase()],
        },
      ],
    });
    expect(parsed.android[0]?.fingerprints).toEqual([FINGERPRINT]);
  });

  it.each([
    [
      "an app ID without a team",
      { ios: { appIds: ["com.brand.app"], paths: [] }, android: [] },
    ],
    [
      "a lower-case team",
      { ios: { appIds: ["abcde12345.com.brand.app"], paths: [] }, android: [] },
    ],
    [
      "a path without /",
      {
        ios: { appIds: ["ABCDE12345.com.brand.app"], paths: ["menu"] },
        android: [],
      },
    ],
    [
      "a one-part package",
      {
        ios: null,
        android: [{ packageName: "brand", fingerprints: [FINGERPRINT] }],
      },
    ],
    [
      "a short fingerprint",
      {
        ios: null,
        android: [{ packageName: "com.brand.app", fingerprints: ["AB:CD"] }],
      },
    ],
    [
      "no fingerprint",
      {
        ios: null,
        android: [{ packageName: "com.brand.app", fingerprints: [] }],
      },
    ],
  ])("refuses %s", (_name, value) => {
    expect(appLinksSchema.safeParse(value).success).toBe(false);
  });

  it("normalizes fingerprints and stores empty settings as null", () => {
    expect(normalizeFingerprint(`SHA256: ${FINGERPRINT.toLowerCase()}`)).toBe(
      FINGERPRINT,
    );
    expect(normalizeFingerprint("not one")).toBe(null);
    expect(
      normalizeAppLinks({ ios: { appIds: [], paths: ["/x"] }, android: [] }),
    ).toBe(null);
    expect(parseAppLinks({ ios: "nope" })).toBe(null);
  });
});

describe("the files a verified custom domain serves", () => {
  it("serves apple-app-site-association as JSON, claiming every short link by default", async () => {
    const host = domain({
      ios: { appIds: ["ABCDE12345.com.brand.app"], paths: [] },
      android: [],
    });
    const response = await get(AASA, host);
    expect(response?.status).toBe(200);
    expect(response?.headers.get("content-type")).toBe("application/json");
    expect(response?.headers.get("location")).toBe(null);
    expect(await response?.json()).toEqual({
      applinks: {
        details: [
          {
            appIDs: ["ABCDE12345.com.brand.app"],
            components: [
              { "/": "/p/*", exclude: true },
              { "/": "/stats/*", exclude: true },
              { "/": "/api/*", exclude: true },
              { "/": "/.well-known/*", exclude: true },
              { "/": "/*" },
            ],
          },
        ],
      },
    });
  });

  it("claims only the paths the owner listed", async () => {
    const host = domain({
      ios: { appIds: ["ABCDE12345.com.brand.app"], paths: ["/menu-*"] },
      android: [],
    });
    const body = await (await get(AASA, host))?.json();
    expect(body.applinks.details[0].components).toEqual([{ "/": "/menu-*" }]);
  });

  it("serves assetlinks.json for the Android apps", async () => {
    const host = domain({
      ios: null,
      android: [{ packageName: "com.brand.app", fingerprints: [FINGERPRINT] }],
    });
    const response = await get(ASSET_LINKS, host);
    expect(response?.status).toBe(200);
    expect(response?.headers.get("content-type")).toBe("application/json");
    expect(await response?.json()).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.brand.app",
          sha256_cert_fingerprints: [FINGERPRINT],
        },
      },
    ]);
    // No iOS app set: no apple-app-site-association.
    expect((await get(AASA, host))?.status).toBe(404);
  });

  it("answers 404 for both when nothing is set", async () => {
    const host = domain(null);
    expect((await get(AASA, host))?.status).toBe(404);
    expect((await get(ASSET_LINKS, host))?.status).toBe(404);
  });

  it("serves nothing on a domain that isn't verified", async () => {
    const host = domain(
      { ios: { appIds: ["ABCDE12345.com.brand.app"], paths: [] }, android: [] },
      false,
    );
    const response = await get(AASA, host);
    expect(response?.status).toBe(404);
    expect(response?.headers.get("content-type")).toContain("text/html");
  });

  it("never touches QRdx's own hosts", async () => {
    expect(await get(AASA, "localhost:3000")).toBeNull();
    expect(await get(ASSET_LINKS, "qrdx.dev")).toBeNull();
  });
});

describe("before the app_links column exists", () => {
  it("answers 404 for both files and keeps the domain's short links working", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    fakeDb.missingColumn("customDomain", "appLinks");
    const host = domain(null);
    for (const path of [AASA, ASSET_LINKS]) {
      const response = await get(path, host);
      expect(response?.status, path).toBe(404);
      expect(response?.headers.get("cache-control"), path).toBe("no-store");
    }
    expect(error).toHaveBeenCalledWith(
      "App links lookup failed:",
      expect.objectContaining({ code: "42703" }),
    );
    const link = await get("/Menu123", host);
    const target = link?.headers.get("x-middleware-rewrite");
    expect(target ? new URL(target).pathname : null).toBe("/q/Menu123");
    error.mockRestore();
  });
});
