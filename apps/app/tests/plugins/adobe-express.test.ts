// The Adobe Express add-on (plugins/adobe-express) builds codes in its own
// panel, so it keeps its own copies of the payload formats and of how a
// saved theme is drawn. These tests hold the copies to the real thing: the
// MCP server's payload builders, the editor's link and phone encoders, the
// editor's props for a saved design, and the other design-tool plugins'
// presets.

import { describe, expect, it } from "vitest";
import {
  buildEmailPayload,
  buildSmsPayload,
  buildVcardPayload,
  buildWifiPayload,
  emailPayloadSchema,
  smsPayloadSchema,
  vcardPayloadSchema,
  wifiPayloadSchema,
} from "@/app/api/mcp/payloads";
import { editorCodeProps } from "@/lib/qr-design/props";
import type { ThemeStyles } from "@/types/theme";
import { encodePhone, normalizeWebUrl } from "@/utils/qr-content-encoder";
import { defaultPresets } from "@/utils/qr-presets";
import {
  buildPayload,
  type ContentFields,
  type ContentType,
} from "../../../../plugins/adobe-express/src/core/content";
import { PRESETS as ADOBE_PRESETS } from "../../../../plugins/adobe-express/src/core/presets";
import {
  type ThemeStyle,
  themeProps,
} from "../../../../plugins/adobe-express/src/core/themes";
import { PRESETS as CHROME_PRESETS } from "../../../../plugins/chrome/src/presets";
import { PRESETS as FIGMA_PRESETS } from "../../../../plugins/figma/src/presets";

function dataOf(type: ContentType, fields: ContentFields): string {
  const payload = buildPayload(type, fields);
  if (!payload.ok) throw new Error(`${payload.field}: ${payload.message}`);
  return payload.data;
}

describe("the add-on's payloads match the MCP server's", () => {
  it.each([
    { ssid: "Home", password: "correct horse", security: "WPA" as const },
    {
      ssid: 'Café;Guest,"5G":x',
      password: 'p"a:ss;w\\rd,1',
      security: "WPA" as const,
    },
    { ssid: "Lobby", security: "nopass" as const, hidden: true },
    { ssid: "Old", password: "abc", security: "WEP" as const },
    { ssid: "New", password: "a WPA3 password", security: "SAE" as const },
  ])("Wi-Fi $ssid ($security)", (input) => {
    expect(dataOf("wifi", input)).toBe(
      buildWifiPayload(wifiPayloadSchema.parse(input)),
    );
  });

  it.each([
    {
      firstName: "Ada",
      lastName: "Lovelace",
      organization: "Analytical Engines, Ltd",
      title: "Programmer",
      phone: "+44 20 7946 0958",
      workPhone: "+44 (20) 7946-0000",
      email: "ada@example.com",
      website: "https://example.com/ada",
      street: "12 Market Street",
      city: "London",
      region: "Greater London",
      postalCode: "EC1A 1BB",
      country: "United Kingdom",
      note: "Line one\nLine two; done",
    },
    { organization: "QRdx" },
    { lastName: "Ünlü", firstName: "é".repeat(60) },
  ])("contact card %#", (input) => {
    const { website, ...rest } = input as typeof input & { website?: string };
    expect(dataOf("contact", input)).toBe(
      buildVcardPayload(vcardPayloadSchema.parse({ ...rest, url: website })),
    );
  });

  it.each([
    { to: "hi@example.com" },
    {
      to: "team+qr@example.com",
      subject: "Hello there & welcome",
      body: "Line 1\nLine 2",
    },
  ])("email to $to", (input) => {
    expect(dataOf("email", input)).toBe(
      buildEmailPayload(emailPayloadSchema.parse(input)),
    );
  });

  it.each([
    { phone: "+1 (415) 555-0123" },
    { phone: "+1 (415) 555-0123", message: "Book table 4 & 5?" },
  ])("SMS to $phone", (input) => {
    expect(dataOf("sms", input)).toBe(
      buildSmsPayload(smsPayloadSchema.parse(input)),
    );
  });
});

describe("the add-on's payloads match the editor's", () => {
  it.each([
    "example.com/menu",
    "https://example.com/a?b=1",
    "http://example.com",
    "localhost:3000/path",
    "münchen.example/karte",
  ])("link %s", (url) => {
    expect(dataOf("url", { url })).toBe(normalizeWebUrl(url));
  });

  it.each(["+1 (415) 555-0123", "+44 20 7946 0958"])("phone %s", (phone) => {
    expect(dataOf("phone", { phone })).toBe(
      encodePhone({ type: "phone", phoneNumber: phone }),
    );
  });
});

describe("a saved theme draws as in the editor", () => {
  const LINK = "https://qrdx.dev/adobe-express";
  // Every built-in design, and designs that set each engine option
  const styles: [string, Partial<ThemeStyles>][] = [
    ...Object.entries(defaultPresets).map(
      ([id, preset]): [string, Partial<ThemeStyles>] => [id, preset.styles],
    ),
    [
      "every option",
      {
        ...defaultPresets.classic?.styles,
        showLogo: true,
        customLogo: "https://example.com/logo.png",
        logoOptions: { size: 0.2, padding: 2 },
        eyeColors: { topLeft: { outer: "#be123c", inner: "#1d4ed8" } },
        eyeShapes: { topRight: { outer: "rounded" } },
        moduleScale: 0.8,
        autoLevel: true,
        shape: "circle",
        bgRadius: 24,
        backdrop: "#f4f4f5",
        halo: { color: "#ffffff" },
        shadow: { dx: 1, dy: 1 },
        eyeGradient: "code",
        finish: "gloss",
        frame: { style: "banner-bottom", text: "Scan me" },
      } as Partial<ThemeStyles>,
    ],
    [
      "options that draw nothing",
      {
        ...defaultPresets.classic?.styles,
        eyeColors: { topLeft: {} },
        moduleScale: 1,
        bgRadius: 0,
        backdrop: "#000000",
        finish: "flat",
        shape: "square",
      } as Partial<ThemeStyles>,
    ],
    ["empty", {}],
  ];

  it.each(styles)("%s", (_name, style) => {
    expect(themeProps(LINK, style as ThemeStyle)).toEqual(
      editorCodeProps(style, LINK),
    );
  });
});

describe("the design-tool plugins offer the same styles", () => {
  it("Adobe Express, Figma and Chrome", () => {
    expect(ADOBE_PRESETS).toEqual(FIGMA_PRESETS);
    expect(ADOBE_PRESETS).toEqual(CHROME_PRESETS);
  });

  // The plugins' copies had drifted to older, lower-contrast versions that
  // scored "Risky" or "Won't scan" in the add-on (6 Dec 2026). Two keep the
  // ids of the styles they replaced, so a saved choice still finds them.
  const PLAYGROUND_ID: Record<string, string> = {
    ocean: "gradientBlue",
    pastel: "pastelDream",
  };

  it.each(ADOBE_PRESETS.map((preset) => [preset.id, preset] as const))(
    "%s has the playground's colors and patterns",
    (id, preset) => {
      const theirs = defaultPresets[PLAYGROUND_ID[id] ?? id];
      if (!theirs) throw new Error(`The playground has no preset for ${id}`);
      const { id: _id, label, ...look } = preset;
      const styles = theirs.styles as Record<string, unknown>;
      const picked = Object.fromEntries(
        Object.keys(look).map((key) => [key, styles[key]]),
      );
      expect(label).toBe(theirs.label);
      // Colors in any case, as the playground writes them in capitals
      expect(JSON.stringify(picked).toLowerCase()).toBe(
        JSON.stringify(look).toLowerCase(),
      );
    },
  );
});
