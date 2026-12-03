// The code pages' English lists that stay in code (CODE_OPTION_COPY for the
// option summaries, VERSION_FIELDS for history and restores) read exactly
// as their catalog copies, so English is the same wherever either is shown.

import assert from "node:assert/strict";
import { createTranslator } from "next-intl";
import { describe, it } from "vitest";
import { listLabels } from "@/app/(app)/dashboard/codes/_lib/code-kind-shared";
import {
  CODE_OPTION_COPY,
  CODE_OPTION_IDS,
  codeOptionCopy,
  formatPlanList,
} from "@/app/(app)/dashboard/codes/_lib/code-options";
import {
  VERSION_FIELD_KEYS,
  VERSION_FIELDS,
} from "@/app/(app)/dashboard/codes/_lib/version-diff";
import en from "@/messages/en.json";

describe("dashboard code copy in the catalog", () => {
  it("matches CODE_OPTION_COPY in English", () => {
    const t = createTranslator({
      locale: "en",
      messages: en,
      namespace: "app.dashboard.codes.codeOptions",
    });
    for (const id of CODE_OPTION_IDS) {
      assert.deepEqual(codeOptionCopy(t, id), CODE_OPTION_COPY[id], id);
    }
  });

  it("matches the VERSION_FIELDS labels in English", () => {
    const t = createTranslator({
      locale: "en",
      messages: en,
      namespace: "app.dashboard.codes.historyPanel.fields",
    });
    for (const field of VERSION_FIELD_KEYS) {
      assert.equal(t(field), VERSION_FIELDS[field].label, field);
    }
  });

  it("keeps English lists without a comma before 'and'", () => {
    assert.equal(
      listLabels(["Header", "Links", "Map"]),
      "Header, Links and Map",
    );
    assert.equal(formatPlanList(["pro", "business"]), "Pro and Business");
    assert.equal(
      listLabels(["Header", "Links", "Map"], "de"),
      "Header, Links und Map",
    );
  });
});
