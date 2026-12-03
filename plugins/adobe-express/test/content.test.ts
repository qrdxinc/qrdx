// What each kind of content encodes to. apps/app/tests/plugins/adobe-express.test.ts
// also holds these payloads to the MCP server's own builders.

import { describe, expect, it } from "vitest";
import {
  buildPayload,
  buildVcard,
  CONTENT_TYPES,
  cleanPhone,
  MAX_BYTES_BY_LEVEL,
  normalizeLink,
} from "../src/core/content";

function data(...args: Parameters<typeof buildPayload>): string {
  const payload = buildPayload(...args);
  if (!payload.ok) throw new Error(`${payload.field}: ${payload.message}`);
  return payload.data;
}

function problem(...args: Parameters<typeof buildPayload>) {
  const payload = buildPayload(...args);
  if (payload.ok) throw new Error(`Expected a problem, got ${payload.data}`);
  return { field: payload.field, message: payload.message };
}

describe("content types", () => {
  it("offers links, text, Wi-Fi, contacts, email, calls and texts", () => {
    expect(CONTENT_TYPES.map((type) => type.id)).toEqual([
      "url",
      "text",
      "wifi",
      "contact",
      "email",
      "phone",
      "sms",
    ]);
  });
});

describe("links", () => {
  it("adds https:// to a bare address and keeps others as typed", () => {
    expect(data("url", { url: "qrdx.dev/pricing" })).toBe(
      "https://qrdx.dev/pricing"
    );
    expect(data("url", { url: "  http://example.com/a?b=c  " })).toBe(
      "http://example.com/a?b=c"
    );
    expect(normalizeLink("")).toBe("");
  });

  it("explains what's wrong", () => {
    expect(problem("url", {})).toMatchObject({ field: "url" });
    expect(problem("url", { url: "https://exa mple.com" })).toEqual({
      field: "url",
      message: "A link can't contain spaces",
    });
  });

  it("says how long is too long, at the design's error correction", () => {
    const url = `https://example.com/${"a".repeat(1700)}`;
    expect(buildPayload("url", { url }, "L").ok).toBe(true);
    const tooLong = problem("url", { url }, "Q");
    expect(tooLong.field).toBe("url");
    expect(tooLong.message).toContain(
      `holds at most ${MAX_BYTES_BY_LEVEL.Q.toLocaleString("en-US")}`
    );
    expect(tooLong.message).toContain("dynamic code on qrdx.dev");
  });
});

describe("text", () => {
  it("keeps line breaks and inner spaces, trims the ends", () => {
    expect(data("text", { text: "  Hello\n  there  " })).toBe("Hello\n  there");
    expect(problem("text", { text: "   " }).field).toBe("text");
  });
});

describe("Wi-Fi", () => {
  it("writes the WIFI: format with escaping", () => {
    expect(
      data("wifi", {
        ssid: "Café;Guest",
        password: 'p"a:ss;w\\rd',
        security: "WPA",
      })
    ).toBe(String.raw`WIFI:T:WPA;S:Café\;Guest;P:p\"a\:ss\;w\\rd;;`);
  });

  it("marks hidden networks and leaves the password out of open ones", () => {
    expect(
      data("wifi", {
        ssid: "Lobby",
        security: "nopass",
        password: "ignored",
        hidden: true,
      })
    ).toBe("WIFI:T:nopass;S:Lobby;H:true;;");
  });

  it("keeps the network name exactly as typed, spaces included", () => {
    expect(data("wifi", { ssid: " Cafe Guest ", password: "longenough" })).toBe(
      "WIFI:T:WPA;S: Cafe Guest ;P:longenough;;"
    );
    expect(problem("wifi", { ssid: "   ", password: "longenough" })).toEqual({
      field: "ssid",
      message: "Enter the network name",
    });
  });

  it("checks the password for the security type", () => {
    expect(problem("wifi", { ssid: "Home", password: "short" })).toEqual({
      field: "password",
      message: "WPA passwords are 8 to 63 characters long",
    });
    expect(problem("wifi", { password: "longenough" }).field).toBe("ssid");
    expect(
      data("wifi", { ssid: "Old", security: "WEP", password: "abc" })
    ).toBe("WIFI:T:WEP;S:Old;P:abc;;");
  });
});

describe("contact cards", () => {
  it("writes a vCard 3.0 with CRLF line endings", () => {
    const vcard = data("contact", {
      firstName: "Ada",
      lastName: "Lovelace",
      organization: "Analytical Engines, Ltd",
      title: "Programmer",
      phone: "+44 20 7946 0958",
      email: "ada@example.com",
      website: "example.com",
      city: "London",
      note: "Line one\nLine two; done",
    });
    expect(vcard).toBe(
      [
        "BEGIN:VCARD",
        "VERSION:3.0",
        "N:Lovelace;Ada;;;",
        "FN:Ada Lovelace",
        "ORG:Analytical Engines\\, Ltd",
        "TITLE:Programmer",
        "TEL;TYPE=CELL:+442079460958",
        "EMAIL;TYPE=INTERNET:ada@example.com",
        "URL:https://example.com",
        "ADR:;;;London;;;",
        String.raw`NOTE:Line one\nLine two\; done`,
        "END:VCARD",
        "",
      ].join("\r\n")
    );
  });

  it("needs a name or an organization", () => {
    expect(problem("contact", { email: "a@example.com" })).toEqual({
      field: "firstName",
      message: "Enter a name or an organization",
    });
    expect(data("contact", { organization: "QRdx" })).toContain("FN:QRdx");
  });

  it("folds long lines at 75 octets without splitting characters", () => {
    const vcard = buildVcard({ firstName: "é".repeat(60) });
    for (const line of vcard.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(vcard.replace(/\r\n /g, "")).toContain(`FN:${"é".repeat(60)}`);
  });

  it("checks phones and email addresses", () => {
    expect(problem("contact", { firstName: "A", phone: "call me" }).field).toBe(
      "phone"
    );
    expect(problem("contact", { firstName: "A", email: "nope" }).field).toBe(
      "email"
    );
  });
});

describe("email, calls and texts", () => {
  it("writes mailto: with the subject and body encoded", () => {
    expect(
      data("email", {
        to: "hi@example.com",
        subject: "Hello there",
        body: "Line 1\nLine 2",
      })
    ).toBe(
      "mailto:hi@example.com?subject=Hello%20there&body=Line%201%0D%0ALine%202"
    );
    expect(problem("email", { to: "not an address" }).field).toBe("to");
  });

  it("writes tel: and sms: with the number cleaned", () => {
    expect(data("phone", { phone: "+1 (555) 010-0199" })).toBe(
      "tel:+15550100199"
    );
    expect(data("sms", { phone: "555 0100", message: "On my way" })).toBe(
      "sms:5550100?body=On%20my%20way"
    );
    expect(data("sms", { phone: "555 0100" })).toBe("sms:5550100");
    expect(cleanPhone("not a number")).toBeNull();
    expect(problem("phone", { phone: "" }).field).toBe("phone");
  });
});
