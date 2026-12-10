// lib/metadata.ts's baseUrl: absolute URLs (canonical, Open Graph, the
// sitemap, template and sample images, emails) point at the dev server's own
// NEXT_PUBLIC_APP_URL in development, whatever its port, and at
// NEXT_PUBLIC_APP_URL elsewhere. Never at VERCEL_PROJECT_PRODUCTION_URL:
// Vercel can name a customer's custom domain there.
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEV_BASE_URL, resolveBaseUrl } from "@/lib/metadata";

const none = {
  devAppUrl: undefined,
  appUrl: undefined,
};

/** A customer's custom domain, attached to the same Vercel project. */
const CUSTOMER_DOMAIN = "go.brand.com";

describe("resolveBaseUrl", () => {
  it("is the dev server's NEXT_PUBLIC_APP_URL in development", () => {
    const url = resolveBaseUrl({
      ...none,
      nodeEnv: "development",
      devAppUrl: "http://localhost:3097",
      appUrl: "http://localhost:3097",
    });
    expect(url.href).toBe("http://localhost:3097/");
  });

  it("falls back to localhost:3000 in development", () => {
    expect(DEV_BASE_URL).toBe("http://localhost:3000");
    for (const devAppUrl of [undefined, ""]) {
      expect(
        resolveBaseUrl({ ...none, nodeEnv: "development", devAppUrl }).href,
      ).toBe("http://localhost:3000/");
    }
  });

  it("is the app URL outside development, then qrdx.dev", () => {
    for (const nodeEnv of ["production", "test", undefined]) {
      expect(
        resolveBaseUrl({
          ...none,
          nodeEnv,
          devAppUrl: "http://localhost:3097",
          appUrl: "https://qrdx.dev",
        }).href,
      ).toBe("https://qrdx.dev/");
      expect(
        resolveBaseUrl({
          ...none,
          nodeEnv,
          appUrl: "https://self-hosted.example.com",
        }).href,
      ).toBe("https://self-hosted.example.com/");
      for (const appUrl of [undefined, ""]) {
        expect(resolveBaseUrl({ ...none, nodeEnv, appUrl }).href).toBe(
          "https://qrdx.dev/",
        );
      }
    }
  });
});

describe("a dev server on another port", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("links canonical URLs, template photos and samples to itself", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3097");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    vi.resetModules();
    const { baseUrl, createMetadata } = await import("@/lib/metadata");
    const { templateMediaUrl } = await import("@/lib/landing/templates/media");
    expect(baseUrl.origin).toBe("http://localhost:3097");
    expect(templateMediaUrl("cafe.webp")).toBe(
      "http://localhost:3097/images/templates/cafe.webp",
    );
    const metadata = createMetadata({ title: "Pricing", path: "/pricing" });
    expect(metadata.alternates?.canonical).toBe(
      "http://localhost:3097/pricing",
    );
  });
});

describe("on Vercel, when the production domain it names is a customer's", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function loadProduction() {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://qrdx.dev");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", CUSTOMER_DOMAIN);
    vi.resetModules();
    return {
      metadata: await import("@/lib/metadata"),
      email: await import("@repo/email/origin"),
      hostname: await import("@/app/(app)/dashboard/domains/_lib/hostname"),
    };
  }

  it("writes canonical URLs, Open Graph URLs and email links on the app URL", async () => {
    const { metadata, email } = await loadProduction();
    expect(metadata.baseUrl.href).toBe("https://qrdx.dev/");
    expect(email.baseUrl.href).toBe("https://qrdx.dev/");
    const page = metadata.createMetadata({ title: "AI", path: "/ai" });
    expect(page.alternates?.canonical).toBe("https://qrdx.dev/ai");
    expect(page.openGraph?.url).toBe("https://qrdx.dev/ai");
  });

  it("keeps routing the customer's domain to their links", async () => {
    const { hostname } = await loadProduction();
    expect(hostname.isPlatformHostname(CUSTOMER_DOMAIN)).toBe(false);
    expect(hostname.isPlatformHostname("qrdx.dev")).toBe(true);
    expect(
      hostname.isCustomDomainRequest(
        new Headers({
          host: CUSTOMER_DOMAIN,
          [hostname.CUSTOM_DOMAIN_HEADER]: "dom_123",
        }),
      ),
    ).toBe(true);
  });
});
