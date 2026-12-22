// Brand Kit parsing, lock checks and scan-score decisions
// (lib/brand-kit/rules.ts). No database or network.
import { describe, expect, it } from "vitest";
import {
  parseBrandKit,
  scanScoreDecision,
  styleGuardrailIssues,
  withBrandKitDefaults,
} from "@/lib/brand-kit/rules";
import { EMPTY_BRAND_KIT } from "@/lib/brand-kit/types";
import type { ThemeStyles } from "@/types/theme";

const lockedKit = parseBrandKit({
  colors: {
    foreground: ["#000000"],
    background: ["#ffffff"],
    accent: ["#112233"],
  },
  logos: [],
  fonts: ["sans"],
  frames: ["banner-bottom"],
  defaultFrame: "banner-bottom",
  lockDesign: true,
  minScanScore: 85,
  scanScoreMode: "warn",
});

const classic: ThemeStyles = {
  fgColor: "#000000",
  bgColor: "#ffffff",
};

describe("parseBrandKit", () => {
  it("returns the empty kit for junk", () => {
    expect(parseBrandKit(null)).toEqual(EMPTY_BRAND_KIT);
  });

  it("normalizes short hex and drops invalid colors", () => {
    const kit = parseBrandKit({
      colors: {
        foreground: ["#000", "nope", "#000000"],
        background: [],
        accent: [],
      },
    });
    expect(kit.colors.foreground).toEqual(["#000000"]);
  });

  it("drops a custom default frame", () => {
    expect(parseBrandKit({ defaultFrame: "custom" }).defaultFrame).toBeNull();
  });
});

describe("styleGuardrailIssues", () => {
  it("allows anything when the kit is unlocked", () => {
    expect(
      styleGuardrailIssues({ fgColor: "#ff0000" }, lockedKit, false),
    ).toEqual([]);
  });

  it("rejects a locked foreground outside the kit", () => {
    const issues = styleGuardrailIssues(
      { fgColor: "#ff0000", bgColor: "#ffffff" },
      lockedKit,
      true,
    );
    expect(issues.some((issue) => issue.path === "fgColor")).toBe(true);
  });

  it("accepts a locked design that stays on the kit", () => {
    expect(styleGuardrailIssues(classic, lockedKit, true)).toEqual([]);
  });

  it("leaves a dimension open when its kit list is empty", () => {
    const kit = parseBrandKit({
      colors: { foreground: [], background: [], accent: [] },
      lockDesign: true,
    });
    expect(
      styleGuardrailIssues(
        { fgColor: "#ff0000", bgColor: "#00ff00" },
        kit,
        true,
      ),
    ).toEqual([]);
  });

  it("rejects a locked frame outside the kit", () => {
    const issues = styleGuardrailIssues(
      { ...classic, frame: { style: "circle" } },
      lockedKit,
      true,
    );
    expect(issues.some((issue) => issue.path === "frame")).toBe(true);
  });

  it("rejects a locked logo that is not in the library", () => {
    const kit = parseBrandKit({
      ...lockedKit,
      logos: [
        {
          id: "logo_1",
          name: "Mark",
          dataUrl: "data:image/png;base64,aaa",
        },
      ],
    });
    const issues = styleGuardrailIssues(
      {
        ...classic,
        showLogo: true,
        customLogo: "data:image/png;base64,bbb",
      },
      kit,
      true,
    );
    expect(issues.some((issue) => issue.path === "customLogo")).toBe(true);
  });
});

describe("scanScoreDecision", () => {
  it("passes when there is no minimum", () => {
    expect(scanScoreDecision(10, EMPTY_BRAND_KIT)).toEqual({ ok: true });
  });

  it("blocks below the minimum in block mode", () => {
    expect(
      scanScoreDecision(70, { minScanScore: 85, scanScoreMode: "block" }),
    ).toEqual({ ok: false, reason: "block", min: 85, score: 70 });
  });

  it("warns below the minimum until override", () => {
    expect(
      scanScoreDecision(70, { minScanScore: 85, scanScoreMode: "warn" }),
    ).toEqual({ ok: false, reason: "warn", min: 85, score: 70 });
    expect(
      scanScoreDecision(70, { minScanScore: 85, scanScoreMode: "warn" }, true),
    ).toEqual({ ok: true });
  });
});

describe("withBrandKitDefaults", () => {
  it("applies the default frame when the design has none", () => {
    expect(withBrandKitDefaults(classic, lockedKit).frame).toEqual({
      style: "banner-bottom",
    });
  });

  it("leaves an existing frame alone", () => {
    const framed = { ...classic, frame: { style: "border" as const } };
    expect(withBrandKitDefaults(framed, lockedKit).frame).toEqual({
      style: "border",
    });
  });
});
