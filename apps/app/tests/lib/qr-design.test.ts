// The design core shared by the AI chat and the MCP design_qr tool
// (lib/qr-design): content validated like the editor's forms, the style
// vocabulary, and the score-and-repair loop. Scores come from the real
// engine (rendered and decoded on the server); a fake score function checks
// the loop's bounds. No model, database or network.
import type { ScanScoreResult } from "qrdx";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  CONTENT_FIELDS,
  CONTENT_TYPE_IDS,
  contentFieldGuide,
  contentInputSchema,
  describeContent,
  validateDesignContent,
} from "@/lib/qr-design/content";
import { logoNamedIn } from "@/lib/qr-design/logo";
import {
  GREAT_SCORE,
  MAX_REPAIRS,
  normalizeDesign,
  repairDesign,
  runDesignLoop,
} from "@/lib/qr-design/repair";
import { scoreDesign } from "@/lib/qr-design/score";
import {
  CLASSIC_STYLE,
  DESIGNER_COLOR_KEYS,
  DESIGNER_COLOR_STOP,
  type DesignStyle,
  designerOutputSchema,
  designStyleSchema,
  fromThemeStyles,
  overlongColor,
  sanitizeDesignStyle,
  styleDiff,
  toThemeStyles,
  withFrameColor,
} from "@/lib/qr-design/style";
import { CONTENT_TYPES_METADATA } from "@/types/qr-content";

describe("content", () => {
  it("covers every content type the editor offers", () => {
    expect([...CONTENT_TYPE_IDS].sort()).toEqual(
      CONTENT_TYPES_METADATA.map((item) => item.type).sort(),
    );
    expect(CONTENT_FIELDS.wifi.map((field) => field.name)).toEqual([
      "ssid",
      "password",
      "encryption",
      "hidden",
      "eapMethod",
      "phase2",
      "identity",
      "anonymousIdentity",
    ]);
    expect(contentFieldGuide()).toContain(
      "wifi (WiFi): ssid*, password, encryption*=WPA|WEP|nopass|SAE|WPA2-EAP, hidden (true/false), eapMethod=PEAP|TTLS|PWD, phase2=MSCHAPV2|GTC|PAP|MSCHAP, identity, anonymousIdentity",
    );
  });

  it("encodes Wi-Fi exactly as the editor does", () => {
    const result = validateDesignContent({
      type: "wifi",
      ssid: "Cafe Guest",
      password: "sunshine123",
      encryption: "WPA",
    });
    expect(result).toEqual({
      ok: true,
      content: {
        type: "wifi",
        ssid: "Cafe Guest",
        password: "sunshine123",
        encryption: "WPA",
      },
      // The editor's form encodes `hidden` as H:false too.
      value: "WIFI:T:WPA;S:Cafe Guest;P:sunshine123;H:false;;",
    });
  });

  it("refuses what the editor's form refuses, with the reason", () => {
    const short = validateDesignContent({
      type: "wifi",
      ssid: "Cafe",
      password: "short",
      encryption: "WPA",
    });
    expect(short.ok).toBe(false);
    expect(!short.ok && short.issues[0]?.message).toMatch(/8-63/);

    const email = validateDesignContent({ type: "email", recipient: "nope" });
    expect(!email.ok && email.issues[0]?.field).toBe("recipient");

    const reddit = validateDesignContent({ type: "reddit" });
    expect(!reddit.ok && reddit.issues[0]?.message).toMatch(
      /username|subreddit/i,
    );
  });

  it("sends an empty password for an open network, as the form does", () => {
    const open = validateDesignContent({
      type: "wifi",
      ssid: "Office Guest",
      encryption: "nopass",
    });
    expect(open.ok && open.value).toBe("WIFI:T:nopass;S:Office Guest;;");
  });

  it("ignores fields that don't belong to the type", () => {
    const result = validateDesignContent({
      type: "url",
      url: "qrdx.dev",
      ssid: "stray",
    });
    expect(result.ok && result.content).toEqual({
      type: "url",
      url: "qrdx.dev",
    });
    expect(result.ok && result.value).toBe("https://qrdx.dev");
  });

  it("builds vCards and describes content without secrets", () => {
    const result = validateDesignContent({
      type: "vcard",
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
    });
    expect(result.ok && result.value).toMatch(/^BEGIN:VCARD/);
    expect(result.ok && describeContent(result.content)).toBe(
      "Contact · Ada Lovelace",
    );
    const wifi = validateDesignContent({
      type: "wifi",
      ssid: "Home",
      password: "correct-horse",
      encryption: "WPA",
    });
    expect(wifi.ok && describeContent(wifi.content)).toBe("WiFi · Home");
  });

  it("takes flat input any provider's tool schema accepts", () => {
    const parsed = contentInputSchema.safeParse({
      type: "upi",
      upiId: "cafe@bank",
      amount: "120",
    });
    expect(parsed.success).toBe(true);
    expect(contentInputSchema.safeParse({ type: "fax" }).success).toBe(false);
  });
});

describe("style", () => {
  it("converts to editor styles with frames, borders and gradients", () => {
    const styles = toThemeStyles({
      ...CLASSIC_STYLE,
      gradients: {
        body: { type: "linear", from: "#1E3A8A", to: "#7C3AED", angle: 45 },
      },
      frame: { style: "banner-bottom", text: "Join our Wi-Fi" },
      logo: "wifi",
    });
    expect(styles.fgColor).toEqual({
      type: "linear",
      angle: 45,
      stops: [
        { color: "#1E3A8A", offset: 0 },
        { color: "#7C3AED", offset: 100 },
      ],
    });
    expect(styles.frame).toEqual({
      style: "banner-bottom",
      text: "Join our Wi-Fi",
    });
    expect(styles).not.toHaveProperty("templateId");
    expect(styles.showLogo).toBe(true);
  });

  it("reads editor styles back, replacing what it can't express", () => {
    const design = fromThemeStyles({
      bgColor: "#ffffff",
      fgColor: "rgba(0,0,0,0.5)",
      bodyPattern: "circle",
      cornerEyePattern: "curly",
      cornerEyeDotPattern: "circle",
      frame: { style: "border", text: "Hi" },
      showLogo: true,
    });
    expect(designStyleSchema.safeParse(design).success).toBe(true);
    expect(design.fgColor).toBe("#000000");
    expect(design.cornerEyePattern).toBe("rounded");
    expect(design.logo).toBe("keep");
    expect(design.frame).toEqual({ style: "border", text: "Hi" });
  });

  it("makes a designer's answer valid instead of failing on it", () => {
    // Models don't keep to regex patterns or length limits; seen live:
    // an explanation written inside a colour.
    const style = sanitizeDesignStyle(
      {
        ...CLASSIC_STYLE,
        fgColor: "#000080 (navy)",
        eyeColor: "#FFF",
        dotColor: "navy",
        frame: {
          style: "badge",
          text: "Save my contact, please, right now",
          color: "#000080",
          textColor: "#FFFFFFShortened to #FFFFFF since navy is dark",
        },
      },
      { ...CLASSIC_STYLE, fgColor: "#111111" },
    );
    expect(designStyleSchema.safeParse(style).success).toBe(true);
    expect(style.fgColor).toBe("#000080");
    expect(style.eyeColor).toBe("#FFFFFF");
    // No colour in it: the dot colour falls back to the dots' colour.
    expect(style.dotColor).toBe("#000080");
    expect(style.frame).toEqual({
      style: "badge",
      text: "Save my contact, please,",
      color: "#000080",
      textColor: "#FFFFFF",
    });
  });

  it("colours a new frame the answer left uncoloured with the eyes' colour", () => {
    // Seen live: the label and its colour, never the frame's colour, so a
    // "deep green and red" design got a black banner.
    const holiday = sanitizeDesignStyle(
      {
        ...CLASSIC_STYLE,
        fgColor: "#052E16",
        eyeColor: "#991B1B",
        dotColor: "#991B1B",
        frame: {
          style: "banner-bottom",
          text: "Happy holidays",
          textColor: "#FFFFFF statistics 0 0 0 0",
        },
      },
      CLASSIC_STYLE,
    );
    expect(holiday.frame).toEqual({
      style: "banner-bottom",
      text: "Happy holidays",
      color: "#991B1B",
      textColor: "#FFFFFF",
    });
    // No eye colour in the answer: the dots' colour, and the band's default
    // white label reads on it.
    const { eyeColor: _eye, dotColor: _dot, ...noEyes } = CLASSIC_STYLE;
    const slate = sanitizeDesignStyle(
      {
        ...noEyes,
        fgColor: "#334155",
        frame: { style: "banner-bottom", text: "Free WiFi" },
      } as Parameters<typeof sanitizeDesignStyle>[0],
      CLASSIC_STYLE,
    );
    expect(slate.frame).toEqual({
      style: "banner-bottom",
      text: "Free WiFi",
      color: "#334155",
    });
    expect(designStyleSchema.safeParse(slate).success).toBe(true);
  });

  it("turns a frame label white or black when it wouldn't read on the colour", () => {
    // A white label on a pale yellow band, then black
    expect(
      withFrameColor(
        { style: "banner-bottom", text: "Menu", textColor: "#FFFFFF" },
        { bgColor: "#FFFFFF", eyeColor: "#FDE68A" },
      ),
    ).toEqual({
      style: "banner-bottom",
      text: "Menu",
      color: "#FDE68A",
      textColor: "#000000",
    });
    // A dark label on a dark band: white
    expect(
      withFrameColor(
        { style: "badge", text: "Hi", textColor: "#111111" },
        { bgColor: "#FFFFFF", eyeColor: "#1E3A8A" },
      ),
    ).toEqual({
      style: "badge",
      text: "Hi",
      color: "#1E3A8A",
      textColor: "#FFFFFF",
    });
    // A border sets its label on the code's background, in the frame's
    // colour: amber on white doesn't read, so the label turns black
    expect(
      withFrameColor(
        { style: "border", text: "Scan" },
        { bgColor: "#FFFFFF", eyeColor: "#FBBF24" },
      ),
    ).toEqual({
      style: "border",
      text: "Scan",
      color: "#FBBF24",
      textColor: "#000000",
    });
    // ...and pale on a dark background reads as it is
    expect(
      withFrameColor(
        { style: "border", text: "Scan" },
        { bgColor: "#0F172A", eyeColor: "#F8FAFC" },
      ),
    ).toEqual({ style: "border", text: "Scan", color: "#F8FAFC" });
  });

  it("makes a label read on the background a coloured border sets it on", () => {
    const white = { bgColor: "#FFFFFF", eyeColor: "#000000" };
    // A white label on a navy border sits on the white background: the
    // border's own label colour, navy, reads there
    expect(
      withFrameColor(
        {
          style: "border",
          text: "Free WiFi",
          color: "#00008B",
          textColor: "#FFFFFF",
        },
        white,
      ),
    ).toEqual({ style: "border", text: "Free WiFi", color: "#00008B" });
    // Pink doesn't read on white at 4.5:1 either: black
    expect(
      withFrameColor(
        {
          style: "rounded-border",
          text: "Follow us",
          color: "#E4405F",
          textColor: "#FFFFFF",
        },
        white,
      ),
    ).toEqual({
      style: "rounded-border",
      text: "Follow us",
      color: "#E4405F",
      textColor: "#000000",
    });
    // A gradient border's label colour, too
    expect(
      withFrameColor(
        { style: "gradient-border", text: "Hi", textColor: "#FFFFFF" },
        white,
      ),
    ).toEqual({ style: "gradient-border", text: "Hi" });
    // A label that reads, one on the frame itself, and no label: as they are
    for (const [frame, bgColor] of [
      [
        {
          style: "border",
          text: "Scan",
          color: "#00008B",
          textColor: "#FFFFFF",
        },
        "#0F172A",
      ],
      [
        {
          style: "banner-bottom",
          text: "Follow us",
          color: "#E1306C",
          textColor: "#B02E77",
        },
        "#FFFFFF",
      ],
      [{ style: "border", color: "#00008B", textColor: "#FFFFFF" }, "#FFFFFF"],
    ] as const) {
      expect(withFrameColor(frame, { bgColor, eyeColor: "#000000" })).toEqual(
        frame,
      );
    }
  });

  it("leaves frames alone that have a colour, colours of their own, or none to set", () => {
    const design = { bgColor: "#FFFFFF", eyeColor: "#991B1B" };
    for (const frame of [
      { style: "banner-bottom", text: "Hi", color: "#000000" },
      { style: "gradient-border", text: "Hi" },
      { style: "official", id: "cafe-cup" },
      { style: "keep" },
      { style: "none" },
    ] as const) {
      expect(withFrameColor(frame, design)).toEqual(frame);
    }
    // Nor one about to be swapped for an official frame, which has colours
    // of its own
    expect(
      sanitizeDesignStyle(
        {
          ...CLASSIC_STYLE,
          eyeColor: "#991B1B",
          frame: { style: "banner-bottom", text: "Coffee time" },
        },
        CLASSIC_STYLE,
        { frameColor: false },
      ).frame,
    ).toEqual({ style: "banner-bottom", text: "Coffee time" });
  });

  it("reads the logo a brief names, for a designer answer stopped before it", () => {
    expect(
      logoNamedIn(
        "Guest WiFi code with the WiFi icon in the middle and a dark blue frame whose label says 'Free WiFi'.",
      ),
    ).toBe("wifi");
    expect(
      logoNamedIn("Instagram look with the Instagram logo in the middle"),
    ).toBe("instagram");
    expect(logoNamedIn("A Wi-Fi icon on a slate frame")).toBe("wifi");
    expect(logoNamedIn("Clean look with the Google Maps logo")).toBe(
      "googlemaps",
    );
    expect(logoNamedIn("Spotify green with the white Spotify logo")).toBe(
      "spotify",
    );
    expect(logoNamedIn("the QRdx logo in the middle")).toBe("qrdx");
    // A "no" earlier in the brief rules out only its own phrase
    expect(
      logoNamedIn(
        "Pink with no gradient, and the Instagram logo in the middle",
      ),
    ).toBe("instagram");
    // None named, one ruled out, or none QRdx can draw
    for (const brief of [
      "Guest WiFi code in a dark slate look with a frame saying 'Free WiFi'",
      "Festive look, no logo, frame saying Happy holidays",
      "Navy dots without the WiFi icon",
      "with our brand logo",
      "Logo in the middle",
      "the qwzxvbn logo",
    ]) {
      expect(logoNamedIn(brief)).toBeUndefined();
    }
  });

  it("knows every colour key of the designer's answer, and only those", () => {
    // From the JSON Schema the model is sent: colours are the strings
    // described as #RRGGBB
    const colours = new Set<string>();
    const others = new Set<string>();
    const walk = (node: unknown, key?: string): void => {
      if (Array.isArray(node)) {
        for (const item of node) walk(item, key);
        return;
      }
      if (!node || typeof node !== "object") return;
      const schema = node as {
        type?: unknown;
        description?: string;
        properties?: Record<string, unknown>;
        anyOf?: unknown[];
      };
      if (key && schema.type === "string") {
        (schema.description?.includes("#RRGGBB") ? colours : others).add(key);
      }
      for (const [name, value] of Object.entries(schema.properties ?? {})) {
        walk(value, name);
      }
      if (schema.anyOf) walk(schema.anyOf, key);
    };
    walk(z.toJSONSchema(designerOutputSchema, { io: "input" }));
    expect([...DESIGNER_COLOR_KEYS].sort()).toEqual([...colours].sort());
    expect([...others].filter((key) => colours.has(key))).toEqual([]);
  });

  it("finds a colour that runs on into a long note, and nothing else", () => {
    const runOn = (color: string) =>
      `${color} ${"0 ".repeat(DESIGNER_COLOR_STOP / 2)}`;
    expect(
      overlongColor({
        bgColor: "#FFFFFF",
        frame: {
          style: "banner-bottom",
          text: "#1 coffee in town, scan",
          textColor: runOn("#FFFFFF"),
        },
      }),
    ).toBe("frame.textColor");
    expect(
      overlongColor({
        gradients: { body: { from: "#052E16", to: runOn("#991B1B") } },
      }),
    ).toBe("gradients.body.to");
    expect(overlongColor({ eyeCenterColorTopLeft: runOn("#991B1B") })).toBe(
      "eyeCenterColorTopLeft",
    );
    // A short note is read to its end (the answer goes on after it); a label
    // may be long and start with "#"; colours still being written are short
    expect(
      overlongColor({
        fgColor: "#05",
        eyeColor: "#991B1B (deep red, festive)",
        frame: {
          style: "badge",
          text: `#1 coffee in town, ${"scan me ".repeat(20)}`,
        },
        logo: "none",
      }),
    ).toBeUndefined();
  });

  it("keeps the colours of the frame a style already has", () => {
    const current: DesignStyle = {
      ...CLASSIC_STYLE,
      eyeColor: "#991B1B",
      frame: {
        style: "banner-bottom",
        text: "Scan me",
        color: "#0051FF",
        textColor: "#FFFFFF",
      },
    };
    const answer = {
      ...current,
      frame: { style: "banner-bottom", text: "Scan for menu" },
    } as Parameters<typeof sanitizeDesignStyle>[0];
    expect(
      sanitizeDesignStyle(answer, current, { inherit: current }).frame,
    ).toEqual({
      style: "banner-bottom",
      text: "Scan for menu",
      color: "#0051FF",
      textColor: "#FFFFFF",
    });
    // A frame the user left black stays black when it's kept...
    const black: DesignStyle = {
      ...current,
      frame: { style: "banner-bottom", text: "Scan me" },
    };
    expect(
      sanitizeDesignStyle(answer, black, { inherit: black }).frame,
    ).toEqual({ style: "banner-bottom", text: "Scan for menu" });
    // ...and a frame the answer changes to is coloured like a new one
    expect(
      sanitizeDesignStyle(
        { ...answer, frame: { style: "badge", text: "Scan for menu" } },
        black,
        { inherit: black },
      ).frame,
    ).toEqual({ style: "badge", text: "Scan for menu", color: "#991B1B" });
  });

  it("lists what changed in plain words", () => {
    expect(
      styleDiff(CLASSIC_STYLE, { ...CLASSIC_STYLE, fgColor: "#1E3A8A" }),
    ).toEqual([
      { key: "fgColor", label: "dots", from: "#000000", to: "#1E3A8A" },
    ]);
  });

  it("never keeps a shape pair the editor blocks", () => {
    const { style, changes } = normalizeDesign(
      {
        ...CLASSIC_STYLE,
        cornerEyePattern: "square",
        bodyPattern: "diamond",
      },
      { hasLogo: false },
    );
    expect(style.cornerEyePattern).not.toBe("square");
    expect(changes[0]).toMatch(/diamond dots next to square eyes/);
  });

  it("drops 'keep' when there is no logo to keep", () => {
    const { style } = normalizeDesign(
      { ...CLASSIC_STYLE, logo: "keep" },
      { hasLogo: false },
    );
    expect(style.logo).toBe("none");
  });
});

/** A pale, risky design: low-contrast dots, circle eyes and a logo at L. */
const RISKY: DesignStyle = {
  ...CLASSIC_STYLE,
  bgColor: "#FFF7ED",
  fgColor: "#FDBA74",
  eyeColor: "#FB923C",
  dotColor: "#FB923C",
  bodyPattern: "circle",
  cornerEyePattern: "circle",
  cornerEyeDotPattern: "circle",
  level: "L",
  logo: "qrdx",
};
const WIFI = "WIFI:T:WPA;S:Cafe Guest;P:sunshine123;;";

describe("repairDesign", () => {
  it("fixes each failed check and says how", () => {
    const { style, changes } = repairDesign(RISKY, [
      { id: "contrast", message: "Low contrast" },
      { id: "eye-shape", message: "Circle eyes" },
      { id: "logo", message: "Logo covers" },
    ]);
    expect(style.cornerEyePattern).toBe("rounded");
    expect(style.level).toBe("H");
    expect(style.fgColor).not.toBe(RISKY.fgColor);
    expect(changes.join("\n")).toMatch(/Darkened the dots \(#FDBA74 → #/);
    expect(changes.join("\n")).toMatch(/error correction from L to H/);
  });
});

describe("runDesignLoop", () => {
  it("repairs a risky design to Great with the real scan score", async () => {
    const result = await runDesignLoop({
      value: WIFI,
      initial: RISKY,
      hasLogo: false,
      score: scoreDesign,
    });
    expect(result.attempts[0]?.grade).not.toBe("great");
    expect(result.grade).toBe("great");
    expect(result.score).toBeGreaterThanOrEqual(GREAT_SCORE);
    expect(result.repairs).toBeGreaterThan(0);
    expect(result.repairs).toBeLessThanOrEqual(MAX_REPAIRS);
    expect(result.fellBack).toBe(false);
    expect(result.changes.length).toBeGreaterThan(0);
    // It kept the orange look rather than falling back to black on white.
    expect(result.style.bgColor).toBe("#FFF7ED");
  });

  it("keeps the colours of long content, deepening them rather than falling back", async () => {
    const vcard = validateDesignContent({
      type: "vcard",
      firstName: "Ada",
      lastName: "Lovelace",
      organization: "Analytical Engines",
      email: "ada@example.com",
      phone: "+441234567890",
    });
    if (!vcard.ok) throw new Error("invalid vCard");
    const result = await runDesignLoop({
      value: vcard.value,
      initial: {
        ...CLASSIC_STYLE,
        bgColor: "#F5F3FF",
        fgColor: "#A78BFA",
        eyeColor: "#A78BFA",
        dotColor: "#A78BFA",
        bodyPattern: "heart",
        cornerEyePattern: "circle",
        frame: { style: "badge", text: "Save my contact" },
      },
      hasLogo: false,
      score: scoreDesign,
    });
    expect(result.grade).toBe("great");
    expect(result.fellBack).toBe(false);
    expect(result.style.bgColor).toBe("#F5F3FF");
    expect(result.style.fgColor).not.toBe("#000000");
    expect(result.style.frame).toEqual({
      style: "badge",
      text: "Save my contact",
    });
    // No repair is wasted on a repeat of the one before.
    const styles = result.attempts.map((attempt) =>
      JSON.stringify(attempt.style),
    );
    expect(new Set(styles).size).toBe(styles.length);
  });

  it("asks the model first and keeps a revision that scores Great", async () => {
    const revise = vi.fn(
      async (
        style: DesignStyle,
        _failed: { id: string }[],
        _score: number,
      ) => ({
        ...style,
        fgColor: "#9A3412",
        eyeColor: "#7C2D12",
        dotColor: "#7C2D12",
        cornerEyePattern: "rounded" as const,
        logo: "none" as const,
      }),
    );
    const result = await runDesignLoop({
      value: WIFI,
      initial: RISKY,
      hasLogo: false,
      score: scoreDesign,
      revise,
    });
    expect(revise).toHaveBeenCalledTimes(1);
    expect(revise.mock.calls[0]?.[1]?.map((check) => check.id)).toEqual(
      expect.arrayContaining(["contrast", "eye-shape"]),
    );
    expect(result.attempts.map((attempt) => attempt.by)).toEqual([
      "initial",
      "model",
    ]);
    expect(result.grade).toBe("great");
    expect(result.changes).toContain("Dots: #FDBA74 → #9A3412");
  });

  it("stops after the repair limit and falls back to a classic code", async () => {
    // A scorer that only passes black-on-white square codes.
    const score = vi.fn(
      async (_value: string, style: ReturnType<typeof toThemeStyles>) =>
        ({
          score:
            style.bodyPattern === "square" && style.fgColor === "#000000"
              ? 100
              : 60,
          grade:
            style.bodyPattern === "square" && style.fgColor === "#000000"
              ? "great"
              : "risky",
          checks: [{ id: "decode-96", passed: false, message: "Doesn't read" }],
        }) satisfies ScanScoreResult,
    );
    // A model that keeps proposing new hearts.
    let call = 0;
    const revise = vi.fn(async (style: DesignStyle) => ({
      ...style,
      bodyPattern: "heart" as const,
      fgColor: ["#123456", "#234567"][call++] ?? "#345678",
    }));
    const result = await runDesignLoop({
      value: WIFI,
      initial: { ...RISKY, frame: { style: "banner-bottom", text: "Wi-Fi" } },
      hasLogo: false,
      score,
      revise,
    });
    // Two model revisions, one deterministic repair, then the fallback.
    expect(revise).toHaveBeenCalledTimes(MAX_REPAIRS - 1);
    expect(result.attempts.map((attempt) => attempt.by)).toEqual([
      "initial",
      "model",
      "model",
      "repair",
      "fallback",
    ]);
    expect(result.repairs).toBe(MAX_REPAIRS);
    expect(result.fellBack).toBe(true);
    // Only the fallback's own change describes the result.
    expect(result.changes).toEqual([
      expect.stringMatching(/classic black-on-white/),
    ]);
    expect(result.grade).toBe("great");
    expect(result.style.frame).toEqual({
      style: "banner-bottom",
      text: "Wi-Fi",
    });
    expect(result.changes.at(-1)).toMatch(/classic black-on-white/);
  });
});
