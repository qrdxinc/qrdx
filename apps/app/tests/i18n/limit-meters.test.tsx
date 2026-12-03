// The plan-limit words of the signed-in app (limits.meters in
// messages/en.json, read by app/(app)/settings/usage/_lib/meters.ts and
// limit-copy.ts): every meter has its own name, in English as it always
// read and apart from the others in every language; the selects on a meter
// name only real meters; and a count against a cap is one ICU message, so
// each language puts the numbers where it reads them (the sidebar's seats
// card read "of 3 5" in Arabic while it was English, 3 Dec 2026).
import { LOCALES } from "@repo/i18n/config";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ENFORCED_ON_CREATE,
  type Meter,
  type MeterId,
  meterLabel,
  meterValue,
} from "@/app/(app)/settings/usage/_lib/meters";
import { LimitNoticeView } from "@/components/app-shell/limit-notice";
import { loadMessages } from "@/lib/i18n/messages";
import en from "@/messages/en.json";
import { EN_METERS, meterIntl } from "../support/meter-intl";

const METER_IDS = Object.keys(ENFORCED_ON_CREATE) as MeterId[];

/** The branch names of the first `{<arg>, select, …}` in `message`. */
function selectBranches(message: string, arg: string): string[] {
  const head = `{${arg}, select,`;
  const start = message.indexOf(head);
  if (start === -1) return [];
  const names: string[] = [];
  let depth = 1;
  let word = "";
  for (const char of message.slice(start + head.length)) {
    if (char === "{") {
      if (depth === 1 && word.trim()) names.push(word.trim());
      word = "";
      depth++;
    } else if (char === "}") {
      depth--;
      if (depth === 0) break;
    } else if (depth === 1) {
      word += char;
    }
  }
  return names;
}

/** Every string under `node`, by its dotted key. */
function strings(node: unknown, prefix = ""): [string, string][] {
  if (typeof node === "string") return [[prefix, node]];
  return Object.entries(node as Record<string, unknown>).flatMap(
    ([key, value]) => strings(value, prefix ? `${prefix}.${key}` : key),
  );
}

describe("meter names", () => {
  it("every meter has a name in en.json, the one it always had", () => {
    expect(
      Object.fromEntries(
        METER_IDS.map((id) => [id, meterLabel(id, EN_METERS.t)]),
      ),
    ).toEqual({
      dynamicCodes: "Dynamic QR codes",
      landingPages: "Landing pages",
      formResponses: "Form responses this month",
      storage: "File storage",
      teamSeats: "Team seats",
      customDomains: "Custom domains",
      savedThemes: "Saved themes",
      oauthApps: "OAuth apps",
      aiArt: "AI art images this month",
      aiThemes: "AI theme requests this month",
    });
    expect(meterLabel("savedThemes", EN_METERS.t, { isTeam: true })).toBe(
      "Shared themes",
    );
  });

  it("the selects on a meter name real meters only", () => {
    const selects = strings(en.limits.meters).filter(([, message]) =>
      message.includes("{meter, select,"),
    );
    expect(selects.length).toBeGreaterThan(5);
    for (const [key, message] of selects) {
      const branches = selectBranches(message, "meter");
      expect(branches, key).toContain("other");
      for (const branch of branches) {
        expect([...METER_IDS, "other"], `${key}: ${branch}`).toContain(branch);
      }
    }
    // The name has a branch of its own for every meter but the last.
    expect(selectBranches(en.limits.meters.label, "meter").sort()).toEqual(
      [...METER_IDS.filter((id) => id !== "aiThemes"), "other"].sort(),
    );
  });

  it.each(LOCALES)(
    "%s names every meter apart from the others",
    async (locale) => {
      const { t } = await meterIntl(locale);
      const labels = METER_IDS.map((id) => meterLabel(id, t));
      for (const label of labels) expect(label.trim()).not.toBe("");
      expect(new Set(labels).size).toBe(METER_IDS.length);
    },
  );
});

describe("a count against a cap", () => {
  const seats = (label: string): Meter => ({
    id: "teamSeats",
    label,
    used: 5,
    limit: 3,
    unit: "count",
  });

  async function card(locale: "en" | "ar") {
    const messages = await loadMessages(locale);
    const intl = await meterIntl(locale);
    const html = renderToStaticMarkup(
      <NextIntlClientProvider
        locale={locale}
        messages={messages}
        timeZone="UTC"
      >
        <LimitNoticeView
          meters={[seats(meterLabel("teamSeats", intl.t))]}
          plan="pro"
          usageHref="/dashboard/acme/settings/usage"
        />
      </NextIntlClientProvider>,
    );
    return { html, intl, messages };
  }

  it("reads as it always did in English", async () => {
    const { html } = await card("en");
    expect(meterValue(seats("Team seats"), "pro", EN_METERS)).toBe("5 of 3");
    expect(html).toContain("Team seats");
    expect(html).toContain("5 of 3");
    expect(html).toContain("Limit reached");
  });

  it("is one message in Arabic, which orders the numbers itself", async () => {
    const { html, intl, messages } = await card("ar");
    const value = messages.limits.meters.value;
    // Translated, with both numbers as arguments.
    expect(value).not.toBe(en.limits.meters.value);
    expect(value).toContain("{used}");
    expect(value).toContain("{limit}");
    const expected = createTranslator({
      locale: "ar",
      messages,
      namespace: "limits.meters",
    })("value", { used: "5", limit: "3" });
    expect(meterValue(seats("x"), "pro", intl)).toBe(expected);
    expect(html).toContain(expected);
    // No English left on the card.
    for (const english of [
      "5 of 3",
      "Team seats",
      "Limit reached",
      "Almost full",
    ]) {
      expect(html).not.toContain(english);
    }
    expect(html).toContain(meterLabel("teamSeats", intl.t));
  });

  it("writes the numbers the language's way", async () => {
    const de = await meterIntl("de");
    const codes: Meter = {
      id: "dynamicCodes",
      label: "x",
      used: 1200,
      limit: 10_000,
      unit: "count",
    };
    const value = meterValue(codes, "pro", de);
    expect(value).toContain("1.200");
    expect(value).toContain("10.000");
    expect(meterValue(codes, "pro", EN_METERS)).toBe("1,200 of 10,000");
  });
});
