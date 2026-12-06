// The "not on npm yet" notice: shown while npm is known to be behind the
// version a page describes, including before a package's first release, and
// gone once npm has it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { getNpmLag, getPublishedVersion } from "@/lib/npm-version";
import reactNativePackage from "../../../../packages/react-native/package.json";

const respond = (body: unknown, status = 200) =>
  vi.fn(async (_url: string, _init?: RequestInit) =>
    Response.json(body, { status }),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getNpmLag", () => {
  it("reports a package npm has never published (404)", async () => {
    vi.stubGlobal("fetch", respond("Not Found", 404));
    expect(await getNpmLag("@qrdx/react-native")).toEqual({
      name: "@qrdx/react-native",
      published: null,
      upcoming: reactNativePackage.version,
    });
    expect(await getPublishedVersion("@qrdx/react-native")).toBeNull();
  });

  it("asks npm for the scoped package's latest tag", async () => {
    const fetch = respond({ version: reactNativePackage.version });
    vi.stubGlobal("fetch", fetch);
    expect(await getNpmLag("@qrdx/react-native")).toBeNull();
    expect(fetch.mock.calls[0]?.[0]).toBe(
      "https://registry.npmjs.org/%40qrdx%2Freact-native/latest",
    );
  });

  it("reports an older version npm still installs", async () => {
    vi.stubGlobal("fetch", respond({ version: "0.0.1" }));
    expect(await getNpmLag("@qrdx/react-native", "0.0.2")).toEqual({
      name: "@qrdx/react-native",
      published: "0.0.1",
      upcoming: "0.0.2",
    });
  });

  it("claims nothing when npm can't be reached or fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    expect(await getNpmLag("@qrdx/react-native")).toBeNull();

    vi.stubGlobal("fetch", respond({ error: "Service Unavailable" }, 503));
    expect(await getNpmLag("@qrdx/react-native")).toBeNull();
  });
});
