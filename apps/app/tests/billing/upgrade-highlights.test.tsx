// The Get Pro dialog's plan lists (components/sections/pricing/
// upgrade-highlights.ts): Pro's leads with what a printed code gets, in the
// order the owner set (7 Dec 2026), every number from code, each line true
// of PLAN_LIMITS.pro, nothing a deployment can't offer, and the words in the
// translated catalog (nav.getProDialog.highlights), not in code.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { buildUpgradeHighlights } from "@/components/sections/pricing/upgrade-highlights";
import {
  AI_ART_PER_MONTH,
  CUSTOM_DOMAINS,
  READY_ART_ALLOWANCE,
  SCENE_GENERATE_PER_MONTH,
} from "@/lib/plan-allowances";
import { PLAN_LIMITS } from "@/lib/plans";
import { SHORT_LINK_BASE } from "@/lib/short-links";
import en from "@/messages/en.json";

const t = createTranslator({
  locale: "en",
  messages: en,
  namespace: "nav.getProDialog.highlights",
});

/** The English of each line, as the dialog renders it. */
function english(options?: Parameters<typeof buildUpgradeHighlights>[0]) {
  const { pro, business } = buildUpgradeHighlights(options);
  return {
    pro: pro.map((line) => {
      switch (line.key) {
        case "customDomain":
          return t("pro.customDomain", { customDomains: line.customDomains });
        case "customSlug":
          // The example goes under the line in the dialog.
          return `${t("pro.customSlug")} [${line.example}]`;
        case "aiArt":
          return t("pro.aiArt", { aiArt: line.aiArt });
        case "readyArt":
          return t("pro.readyArt", { readyArt: line.readyArt });
        case "sceneGenerate":
          return t("pro.sceneGenerate", { scenes: line.scenes });
        default:
          return t(`pro.${line.key}`);
      }
    }),
    business: business.map((line) =>
      line.key === "domainsAndMembers"
        ? t("business.domainsAndMembers", {
            customDomains: line.customDomains,
          })
        : t(`business.${line.key}`),
    ),
  };
}

const host = new URL(SHORT_LINK_BASE).host;

describe("Pro's list", () => {
  it("leads with what a printed code gets, in the set order", () => {
    expect(english({ sceneGenerate: true }).pro).toEqual([
      `Your own domain on the short link (${CUSTOM_DOMAINS.pro} custom domains)`,
      `A back-half you choose instead of a random one [${host}/q/spring-menu]`,
      "An email at each scan milestone, plus a weekly summary",
      "Passwords, start and end dates, and scan limits",
      `${AI_ART_PER_MONTH.pro} AI art images a month`,
      `${READY_ART_ALLOWANCE.pro.count} ready-made designs a month from the AI art gallery`,
      `${SCENE_GENERATE_PER_MONTH.pro} 3D scenes a month that AI builds from your description`,
      "Unlimited dynamic codes, hosted pages and scan history",
    ]);
  });

  it("lists Generate's scenes only where the deployment offers it (released, with its AI key)", () => {
    const on = english({ sceneGenerate: true }).pro;
    for (const off of [english({ sceneGenerate: false }).pro, english().pro]) {
      expect(off).not.toContainEqual(expect.stringContaining("3D scene"));
      // The rest stays as it was.
      expect(off).toEqual(on.filter((line) => !line.includes("3D scene")));
    }
  });

  it("drops the ready-made designs where the deployment says so", () => {
    expect(english({ readyArt: false }).pro).not.toContainEqual(
      expect.stringContaining("ready-made"),
    );
  });

  it("says only what Pro has", () => {
    const pro = PLAN_LIMITS.pro;
    expect(pro.customDomains).toBe(CUSTOM_DOMAINS.pro);
    expect(pro.customDomains).toBeGreaterThan(PLAN_LIMITS.free.customDomains);
    expect(pro.customSlugs).toBe(true);
    expect(pro.emailAlerts).toBe(true);
    expect(pro.linkControls).toBe(true);
    expect(pro.aiArtPerMonth).toBe(AI_ART_PER_MONTH.pro);
    // Generate's allowance isn't in PLAN_LIMITS: lib/scenes/allowance.ts
    // reads SCENE_GENERATE_PER_MONTH, which Free has none of.
    expect(SCENE_GENERATE_PER_MONTH.pro).toBeGreaterThan(
      SCENE_GENERATE_PER_MONTH.free,
    );
    expect(pro.dynamicCodes).toBe(Number.POSITIVE_INFINITY);
    expect(pro.landingPages).toBe(Number.POSITIVE_INFINITY);
    expect(pro.analyticsRetentionDays).toBe(Number.POSITIVE_INFINITY);
  });

  it("leaves out what this deployment can't offer", () => {
    const lines = english({
      customDomains: false,
      email: false,
      aiArt: false,
      sceneGenerate: false,
    }).pro;
    expect(lines).toEqual([
      `A back-half you choose instead of a random one [${host}/q/spring-menu]`,
      "Passwords, start and end dates, and scan limits",
      "Unlimited dynamic codes, hosted pages and scan history",
    ]);
  });
});

describe("Business's list", () => {
  it("is as it was, with its numbers from code", () => {
    expect(english().business).toEqual([
      "Everything in Pro",
      "White-label pages with custom CSS",
      `${CUSTOM_DOMAINS.business} custom domains and unlimited team members`,
      "Conversion tracking and webhooks",
    ]);
    expect(PLAN_LIMITS.business.customDomains).toBe(CUSTOM_DOMAINS.business);
    expect(PLAN_LIMITS.business.teamMembers).toBe(Number.POSITIVE_INFINITY);
  });

  it("without the licence or custom domains, says what's left", () => {
    expect(
      english({ customDomains: false, whiteLabel: false, conversions: false })
        .business,
    ).toEqual([
      "Everything in Pro",
      "Hosted pages without the QRdx footer",
      "Unlimited team members",
      "Webhooks",
    ]);
  });
});
