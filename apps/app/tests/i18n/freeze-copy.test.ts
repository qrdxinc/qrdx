// Copy that the second review found out of step with the freeze rule
// (lib/freeze): the Pro preview's end counts as a move to Free and says so
// where the preview is offered, shown and announced; a frozen code can be
// paused and resumed, and every refusal says so; the keep page names the
// weekly bound on changes; the docs say the same.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FROZEN_CODE_MESSAGE } from "@/lib/freeze/rule";

const en = JSON.parse(
  readFileSync(join(__dirname, "../../messages/en.json"), "utf8"),
) as Record<string, unknown>;

function at(path: string): string {
  let node: unknown = en;
  for (const key of path.split(".")) {
    node = (node as Record<string, unknown> | undefined)?.[key];
  }
  expect(typeof node, path).toBe("string");
  return node as string;
}

const docs = (file: string) =>
  readFileSync(join(__dirname, "../../../docs/content/docs", file), "utf8");

describe("the Pro preview's copy", () => {
  it("says a preview that ends counts as a move to Free, with the date", () => {
    for (const key of [
      "app.dashboard.settings.usage.page.proPreview.whenItEnds",
      "nav.proPreview.note",
    ]) {
      expect(at(key), key).toContain("{freezeFromDate}");
      expect(at(key), key).toMatch(/frozen/);
    }
    expect(at("emails.proPreviewEnding.overLimit")).toMatch(/frozen/);
    expect(at("guarantee.scenarios.limit.outcome")).toMatch(/Pro preview/);
  });

  it("is said in the help pages too", () => {
    expect(docs("help/account-and-billing/never-hostage.mdx")).toMatch(
      /Pro preview/,
    );
    expect(docs("plans-and-limits.mdx")).toMatch(/Pro preview/);
  });
});

describe("pausing and resuming a frozen code", () => {
  it("is named in the one refusal message and its translations' source", () => {
    expect(FROZEN_CODE_MESSAGE).toMatch(/[Pp]ausing/);
    for (const key of [
      "codeActions.lifecycle.frozen",
      "codeActions.marketing.frozen",
      "codeActions.qrCodes.frozen",
    ]) {
      expect(at(key), key).toBe(FROZEN_CODE_MESSAGE);
    }
    expect(at("app.dashboard.codes.codeOverview.frozenNote")).toMatch(
      /[Pp]ausing/,
    );
    // The notice is two sentences and links to the rest (turn 6).
    expect(at("app.dashboard.codes.frozenNotice.howItWorks")).toMatch(/How/);
  });
});

describe("the keep page", () => {
  it("names the weekly bound on changes and counts the kept set", () => {
    expect(at("app.dashboard.codes.keep.dropsAll")).toMatch(/drop up to/);
    expect(at("app.dashboard.codes.keep.chosenOfLimit")).toMatch(/kept/);
    expect(at("app.dashboard.codes.keep.dropFirst")).toMatch(/[Dd]rop/);
    expect(at("app.dashboard.codes.keep.nothingFrozen")).not.toMatch(
      /stay editable and measured first/,
    );
  });

  it("the guarantee says the same about the bound", () => {
    for (const key of [
      "guarantee.scenarios.cancel.outcome",
      "guarantee.scenarios.limit.outcome",
    ]) {
      expect(at(key), key).toMatch(/drop at most/);
    }
    expect(docs("help/account-and-billing/never-hostage.mdx")).toMatch(
      /drop at most/,
    );
  });

  it("a page shared with a kept code can be published", () => {
    expect(docs("landing-pages.mdx")).toMatch(/opened only by/);
  });
});
