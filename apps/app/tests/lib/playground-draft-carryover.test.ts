import { describe, expect, it } from "vitest";
import {
  parsePlaygroundDraft,
  takePlaygroundDraftCarryover,
} from "@/lib/playground-draft-carryover";
import { EDITOR_STORAGE_KEY } from "@/lib/sign-up-nudges";

function fakeStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe("playground draft carry-over", () => {
  it("extracts URL destination and style from persisted editor state", () => {
    const raw = JSON.stringify({
      state: {
        contentType: "url",
        contentConfigs: { url: { url: "https://agency.example/menu" } },
        themeState: { styles: { fgColor: "#111111", bgColor: "#ffffff" } },
      },
    });
    expect(parsePlaygroundDraft(raw)).toEqual({
      destination: "https://agency.example/menu",
      style: { fgColor: "#111111", bgColor: "#ffffff" },
    });
  });

  it("ignores non-URL drafts and existing QRdx short links", () => {
    expect(
      parsePlaygroundDraft(
        JSON.stringify({
          state: { contentType: "wifi", value: "WIFI:S:Cafe;;" },
        }),
      ),
    ).toBeNull();
    expect(
      parsePlaygroundDraft(
        JSON.stringify({
          state: {
            contentType: "url",
            contentConfigs: { url: { url: "https://qrdx.dev/q/abc123" } },
          },
        }),
      ),
    ).toBeNull();
  });

  it("carries the draft over at most once per tab", () => {
    const local = fakeStorage({
      [EDITOR_STORAGE_KEY]: JSON.stringify({
        state: {
          contentType: "url",
          contentConfigs: { url: { url: "https://studio.example" } },
        },
      }),
    });
    const session = fakeStorage();
    expect(takePlaygroundDraftCarryover(local, session)?.destination).toBe(
      "https://studio.example",
    );
    expect(takePlaygroundDraftCarryover(local, session)).toBeNull();
  });
});
