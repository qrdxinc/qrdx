// 2FA keys and eSIM activation codes stay in the browser
// (lib/secret-payloads.ts): the editor's saved state drops them, the AI
// chat's editor context leaves them out, AI art and the MCP tools refuse
// them, and the Get code dialog's MCP arguments use the sample instead.

import { describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("window", {
    location: { search: "", pathname: "/playground", hash: "" },
    localStorage: {
      clear: () => items.clear(),
      getItem: (key: string) => items.get(key) ?? null,
      removeItem: (key: string) => items.delete(key),
      setItem: (key: string, value: string) => items.set(key, String(value)),
    },
  });
  return items;
});
vi.mock("@/actions/qr-themes", () => ({ getThemes: vi.fn() }));
vi.mock("@/actions/user-settings", () => ({ getUserSettings: vi.fn() }));
vi.mock("@/actions/qr-codes", () => ({
  createQrCode: vi.fn(),
  updateQrCode: vi.fn(),
}));
vi.mock("@/actions/community", () => ({
  getSavedCommunityFrames: vi.fn(async () => []),
}));
vi.mock("@repo/auth/client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false }) },
}));

const {
  holdsSecret,
  isSecretContentType,
  isSecretPayload,
  withoutSecretConfigs,
} = await import("@/lib/secret-payloads");
const { useQREditorStore } = await import("@/store/editor-store");
const { editorContext } = await import("@/lib/hooks/chat-engine");
const { artPayloadIssue } = await import(
  "@/components/editor/art/ai-art-intent"
);
const { LEFT_OUT, mcpSnippet } = await import(
  "@/components/editor/action-bar/code-snippets"
);
const { mcpContentInputSchema, contentInputSchema, mcpContentCatalog } =
  await import("@/lib/qr-design/content");
const { refusedSecretContent, SECRET_CONTENT_REFUSAL } = await import(
  "@/app/api/mcp/secret-content"
);
const { encodeQRContent } = await import("@/utils/qr-content-encoder");
const { defaultThemeState } = await import("@/config/qr");

const SECRET = "HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ";
const TOTP = {
  type: "totp" as const,
  issuer: "ACME Co",
  account: "john.doe@email.com",
  secret: SECRET,
};
const ESIM = {
  type: "esim" as const,
  smdpAddress: "smdp.example.com",
  matchingId: "KL14XA-8C7RLY",
};

describe("secret payloads", () => {
  it("names the credential types and payloads", () => {
    expect(isSecretContentType("totp")).toBe(true);
    expect(isSecretContentType("esim")).toBe(true);
    expect(isSecretContentType("matter")).toBe(false);
    expect(isSecretPayload(" otpauth://totp/A:b?secret=X")).toBe(true);
    expect(isSecretPayload("OTPAUTH-MIGRATION://offline?data=x")).toBe(true);
    expect(isSecretPayload("LPA:1$SMDP.EXAMPLE.COM$X")).toBe(true);
    expect(isSecretPayload("https://example.com/otpauth://")).toBe(false);
    expect(holdsSecret("text", "otpauth://totp/A:b?secret=X")).toBe(true);
    expect(holdsSecret("url", "https://example.com")).toBe(false);
  });

  it("drops secret configs, and any config holding a secret payload", () => {
    expect(
      withoutSecretConfigs({
        totp: TOTP,
        esim: ESIM,
        text: { type: "text", text: "otpauth://totp/A:b?secret=X" },
        url: { type: "url", url: "https://example.com" },
      }),
    ).toEqual({ url: { type: "url", url: "https://example.com" } });
  });
});

describe("the editor's saved state", () => {
  it("never holds a 2FA secret or an eSIM code", () => {
    const store = useQREditorStore.getState();
    store.setContentType("totp");
    store.setContentConfig("totp", TOTP);
    store.setContentConfig("esim", ESIM);
    store.setValue(encodeQRContent(TOTP));
    const saved = storage.get("editor-storage") ?? "";
    expect(saved).toContain('"contentType":"totp"');
    expect(saved).not.toContain(SECRET);
    expect(saved).not.toContain("KL14XA");
    expect(saved).not.toContain("otpauth");
    // The tab keeps them in memory while it's open.
    expect(useQREditorStore.getState().value).toContain(SECRET);
  });
});

describe("the AI chat's editor context", () => {
  it("sends the type only, as if there were no content", () => {
    const store = useQREditorStore.getState();
    store.setContentType("totp");
    store.setContentConfig("totp", TOTP);
    store.setValue(encodeQRContent(TOTP));
    const context = editorContext();
    expect(context.contentType).toBe("totp");
    expect(context.value).toBe("");
    expect(context.content).toBeUndefined();
    expect(JSON.stringify(context)).not.toContain(SECRET);
  });

  it("leaves out an otpauth:// URI typed as text too", () => {
    const store = useQREditorStore.getState();
    const text = `otpauth://totp/A:b?secret=${SECRET}`;
    store.setContentType("text");
    store.setContentConfig("text", { type: "text", text });
    store.setValue(text);
    expect(JSON.stringify(editorContext())).not.toContain(SECRET);
  });
});

describe("AI art and the MCP tools", () => {
  it("AI art refuses a secret payload", () => {
    expect(artPayloadIssue(encodeQRContent(TOTP))).toBe("secret");
    expect(artPayloadIssue(encodeQRContent(ESIM))).toBe("secret");
    expect(artPayloadIssue("https://example.com")).toBeNull();
  });

  it("the Get code dialog's MCP arguments use the sample", () => {
    const snippet = mcpSnippet({
      style: defaultThemeState.styles,
      value: encodeQRContent(TOTP),
      contentType: "totp",
      content: TOTP,
    });
    expect(snippet.code).not.toContain(SECRET);
    expect(snippet.omitted).toContain(LEFT_OUT.secretContent);
  });

  it("design_qr and the AI designer don't offer the credential types", () => {
    for (const schema of [mcpContentInputSchema, contentInputSchema]) {
      expect(schema.safeParse(TOTP).success).toBe(false);
      expect(schema.safeParse({ type: "esim" }).success).toBe(false);
    }
    // The AI designer takes the other device types; design_qr holds them
    // back until the tool directories review its definition (MCP_HELD_TYPES).
    expect(contentInputSchema.safeParse({ type: "matter" }).success).toBe(true);
    expect(mcpContentInputSchema.safeParse({ type: "matter" }).success).toBe(
      false,
    );
    const types = mcpContentCatalog().map((entry) => entry.type);
    expect(types).not.toContain("totp");
    expect(types).not.toContain("esim");
    expect(types).not.toContain("bluetooth-audio");
    expect(refusedSecretContent({ type: "totp" })).toBe(SECRET_CONTENT_REFUSAL);
    expect(refusedSecretContent({ type: "wifi" })).toBeNull();
  });
});

describe("the default state", () => {
  it("is untouched for other types", () => {
    const store = useQREditorStore.getState();
    store.setContentType("url");
    store.setValue("https://example.com/spring");
    expect(storage.get("editor-storage")).toContain("example.com/spring");
  });
});
