// Saved QRdx themes: reading them with an API key (fake fetch) and drawing
// a theme's design.

import { describe, expect, it, vi } from "vitest";
import {
  API_URL,
  isApiKeyFormat,
  listThemes,
  QRDX_LOGO,
  ThemesError,
  themeProps,
} from "../src/core/themes";

const KEY = `qrdx_${"a1B2".repeat(10)}`;

function respond(status: number, body: unknown) {
  return vi.fn(
    async (_url: string, _init?: RequestInit) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      })
  );
}

async function failure(promise: Promise<unknown>): Promise<ThemesError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ThemesError) return error;
    throw error;
  }
  throw new Error("Expected a ThemesError");
}

describe("API keys", () => {
  it("recognizes QRdx keys before sending them anywhere", () => {
    expect(isApiKeyFormat(KEY)).toBe(true);
    expect(isApiKeyFormat(` ${KEY} `)).toBe(true);
    expect(isApiKeyFormat("qrdx_short")).toBe(false);
    expect(isApiKeyFormat(`sk_${"a".repeat(40)}`)).toBe(false);
  });
});

describe("listThemes", () => {
  it("reads GET /v1/themes with the key as a bearer token, A to Z", async () => {
    const fetchImpl = respond(200, {
      data: [
        { id: "t2", name: "zebra", style: { fgColor: "#111111" } },
        { id: "t1", name: "Autumn", style: { bodyPattern: "circle" } },
        { id: "t3", name: "Broken", style: null },
        { name: "No id", style: {} },
      ],
    });
    const themes = await listThemes(KEY, fetchImpl as unknown as typeof fetch);
    expect(themes.map((theme) => theme.name)).toEqual(["Autumn", "zebra"]);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe(`${API_URL}/themes`);
    expect(url).toBe("https://api.qrdx.dev/v1/themes");
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      `Bearer ${KEY}`
    );
  });

  it("never sends something that isn't a key", async () => {
    const fetchImpl = respond(200, { data: [] });
    const error = await failure(
      listThemes("my password", fetchImpl as unknown as typeof fetch)
    );
    expect(error.kind).toBe("format");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("says when the key is wrong or can't read themes", async () => {
    const rejected = await failure(
      listThemes(
        KEY,
        respond(401, { error: "invalid_token" }) as unknown as typeof fetch
      )
    );
    expect(rejected.kind).toBe("key");
    const scoped = await failure(
      listThemes(
        KEY,
        respond(403, {
          error: "insufficient_scope",
          message: "Needs themes:read",
        }) as unknown as typeof fetch
      )
    );
    expect(scoped.kind).toBe("scope");
    expect(scoped.message).toContain("can't read saved themes");
  });

  it("passes the API's own message on other errors", async () => {
    const error = await failure(
      listThemes(
        KEY,
        respond(429, {
          error: "rate_limited",
          message: "Too many requests. Try again in 30 seconds.",
        }) as unknown as typeof fetch
      )
    );
    expect(error.kind).toBe("api");
    expect(error.message).toBe("Too many requests. Try again in 30 seconds.");
  });

  it("says when QRdx can't be reached (offline, or blocked by CORS)", async () => {
    const error = await failure(
      listThemes(KEY, (() =>
        Promise.reject(
          new TypeError("Failed to fetch")
        )) as unknown as typeof fetch)
    );
    expect(error.kind).toBe("network");
  });

  it("refuses an answer it can't read", async () => {
    const error = await failure(
      listThemes(KEY, respond(200, { themes: [] }) as unknown as typeof fetch)
    );
    expect(error.kind).toBe("api");
  });
});

describe("themeProps", () => {
  it("draws the saved design's colors, shapes and frame", () => {
    const props = themeProps("https://qrdx.dev", {
      fgColor: "#112233",
      bgColor: "#fafafa",
      bodyPattern: "circle",
      cornerEyePattern: "rounded",
      level: "H",
      margin: 3,
    });
    expect(props).toMatchObject({
      value: "https://qrdx.dev",
      fgColor: "#112233",
      bgColor: "#fafafa",
      bodyPattern: "circle",
      cornerEyePattern: "rounded",
      level: "H",
      margin: 3,
      hideLogo: true,
    });
  });

  it("shows QRdx's logo, or the theme's own, only when the theme shows one", () => {
    expect(themeProps("x", { showLogo: true }).logo).toBe(QRDX_LOGO);
    expect(themeProps("x", { showLogo: true }, "logo.png").logo).toBe(
      "logo.png"
    );
    const own = themeProps("x", {
      showLogo: true,
      customLogo: "https://files.example/logo.png",
    });
    expect(own.logo).toBe("https://files.example/logo.png");
    expect(own.hideLogo).toBe(false);
    expect(themeProps("x", {}).hideLogo).toBe(true);
  });

  it("keeps engine options only when they draw something", () => {
    const plain = themeProps("x", {
      moduleScale: 1,
      bgRadius: 0,
      backdrop: "#000000",
      shape: "square",
    });
    expect(plain).not.toHaveProperty("moduleScale");
    expect(plain).not.toHaveProperty("bgRadius");
    expect(plain).not.toHaveProperty("backdrop");
    expect(plain).not.toHaveProperty("shape");
    const looks = themeProps("x", {
      moduleScale: 0.8,
      bgRadius: 24,
      backdrop: "#000000",
      shape: "circle",
    });
    expect(looks).toMatchObject({
      moduleScale: 0.8,
      bgRadius: 24,
      backdrop: "#000000",
      shape: "circle",
    });
  });
});
