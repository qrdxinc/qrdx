// QR Sekai scenes stay on QRdx's own pages: the REST API (/v1/community),
// the MCP community tools and the OpenAPI document (and the SDKs built from
// it) never see the "scene" type. lib/community/api.ts searches only
// API_COMMUNITY_TYPES and refuses a scene's id; the routes' and tools'
// schemas don't name it.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  available: false,
  fullText: vi.fn(),
  listItems: vi.fn(),
  listScenes: vi.fn(),
  getItem: vi.fn(),
}));

vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  revalidateTag: vi.fn(),
}));
vi.mock("@/lib/log-error", () => ({ logError: vi.fn() }));
vi.mock("@/lib/community/search", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/community/search")>()),
  fullTextSearchAvailable: async () => state.available,
}));
vi.mock("@/lib/community/queries", () => ({
  getItem: (...args: unknown[]) => state.getItem(...args),
  listFrames: async () => [],
  listItems: (...args: unknown[]) => state.listItems(...args),
  listScenes: (...args: unknown[]) => state.listScenes(...args),
  searchItemsFullText: (...args: unknown[]) => state.fullText(...args),
}));

import { communityItemsQuerySchema } from "@/app/api/v1/community/_lib/schemas";
import {
  CommunityItemError,
  communityItemStyle,
  getCommunityItem,
  parseCommunityItemId,
  searchCommunity,
  searchCommunityCards,
} from "@/lib/community/api";
import {
  API_COMMUNITY_TYPES,
  COMMUNITY_TYPES,
  isApiCommunityType,
} from "@/lib/community/types";

const APP = join(__dirname, "..", "..");

beforeEach(() => {
  state.available = false;
  for (const fn of [
    state.fullText,
    state.listItems,
    state.listScenes,
    state.getItem,
  ]) {
    fn.mockReset();
  }
  state.listItems.mockResolvedValue([]);
  state.listScenes.mockResolvedValue([]);
  state.fullText.mockResolvedValue({ cards: [], total: 0 });
});

describe("the API's community types", () => {
  it("are every type but scenes", () => {
    expect(COMMUNITY_TYPES).toContain("scene");
    expect(API_COMMUNITY_TYPES).not.toContain("scene");
    expect([...API_COMMUNITY_TYPES, "scene"].sort()).toEqual(
      [...COMMUNITY_TYPES].sort(),
    );
    expect(isApiCommunityType("scene")).toBe(false);
  });
});

describe("searchCommunity (REST and MCP)", () => {
  it("never lists scenes, asked for them or not", async () => {
    await expect(searchCommunity({ type: "scene" as never })).resolves.toEqual({
      items: [],
      total: 0,
    });
    await searchCommunity({ q: "castle" });
    expect(state.listScenes).not.toHaveBeenCalled();
    const asked = state.listItems.mock.calls.map(
      ([options]) => (options as { type: string }).type,
    );
    expect(asked).not.toContain("scene");
  });

  it("leaves scenes out of the full-text search too", async () => {
    state.available = true;
    await searchCommunity({ q: "castle" });
    expect(state.fullText).toHaveBeenCalledWith(
      expect.objectContaining({ types: API_COMMUNITY_TYPES }),
    );
  });

  it("still finds scenes for the community's own search", async () => {
    await searchCommunityCards({ q: "castle" });
    expect(state.listScenes).toHaveBeenCalled();
  });
});

describe("one item by id (REST, MCP, /v1/qr?item=)", () => {
  it("refuses a scene's id", async () => {
    expect(parseCommunityItemId("scene:castle")).toBeNull();
    await expect(getCommunityItem("scene:castle")).resolves.toBeNull();
    await expect(communityItemStyle("scene:castle")).rejects.toBeInstanceOf(
      CommunityItemError,
    );
    expect(state.getItem).not.toHaveBeenCalled();
  });
});

describe("the schemas and the OpenAPI document", () => {
  it("don't name the scene type", () => {
    expect(communityItemsQuerySchema.safeParse({ type: "scene" }).success).toBe(
      false,
    );
    const tools = readFileSync(join(APP, "app/api/mcp/tools.ts"), "utf8");
    const enums = tools.match(/z\s*\.enum\(\[[^\]]*"theme"[^\]]*\]\)/g) ?? [];
    expect(enums.length).toBeGreaterThan(0);
    for (const list of enums) expect(list).not.toContain('"scene"');
    const openapi = JSON.parse(
      readFileSync(join(APP, "public/openapi.json"), "utf8"),
    ) as unknown;
    const types = new Set<string>();
    const walk = (node: unknown) => {
      if (Array.isArray(node)) {
        for (const value of node) walk(value);
      } else if (node && typeof node === "object") {
        const record = node as Record<string, unknown>;
        if (
          Array.isArray(record.enum) &&
          record.enum.includes("theme") &&
          record.enum.includes("frame")
        ) {
          for (const value of record.enum) types.add(String(value));
        }
        for (const value of Object.values(record)) walk(value);
      }
    };
    walk(openapi);
    expect(types.size).toBeGreaterThan(0);
    expect(types.has("scene")).toBe(false);
  });
});
