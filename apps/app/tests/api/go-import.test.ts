// qrdx.dev/go, the Go module's import path (app/(app)/go/[[...path]]/route.ts,
// lib/go-import.ts). The go command asks for each package with ?go-get=1
// and reads the go-import meta tag: the repository and the module's folder
// in it (sdks/go). Everyone else is sent to the docs on pkg.go.dev. The
// proxy leaves the path alone on QRdx's own hosts; on a customer's domain
// /go is a short link, so the proxy takes it first. next.config.ts's side
// is in tests/lib/go-import-routing.test.ts.

import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { goDocsUrl, goImportPage, goPackagePath } from "@/lib/go-import";

const route = await import("@/app/(app)/go/[[...path]]/route");

const GO_IMPORT =
  '<meta name="go-import" content="qrdx.dev/go git https://github.com/qrdxinc/qrdx sdks/go">';
const GO_SOURCE =
  '<meta name="go-source" content="qrdx.dev/go https://github.com/qrdxinc/qrdx/tree/main/sdks/go https://github.com/qrdxinc/qrdx/tree/main/sdks/go{/dir} https://github.com/qrdxinc/qrdx/blob/main/sdks/go{/dir}/{file}#L{line}">';

const get = (url: string, path?: string[]) =>
  route.GET(new NextRequest(`https://qrdx.dev${url}`), {
    params: Promise.resolve(path ? { path } : {}),
  });

describe("GET /go?go-get=1", () => {
  it.each([
    ["/go?go-get=1", undefined],
    ["/go/webhook?go-get=1", ["webhook"]],
    ["/go/internal/x?go-get=1", ["internal", "x"]],
  ])("%s names the module's repository and folder", async (url, path) => {
    const response = await get(url, path);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/html; charset=utf-8",
    );
    const html = await response.text();
    // The prefix is the module's path for every package under it.
    expect(html).toContain(GO_IMPORT);
    expect(html).toContain(GO_SOURCE);
    // The go command reads the head until the body starts.
    expect(html.indexOf(GO_IMPORT)).toBeLessThan(html.indexOf("<body>"));
  });

  it("is cached at the edge", async () => {
    const response = await get("/go?go-get=1");
    expect(response.headers.get("cache-control")).toContain("s-maxage=");
  });
});

describe("GET /go for people", () => {
  it.each([
    ["/go", undefined, "https://pkg.go.dev/qrdx.dev/go"],
    ["/go/webhook", ["webhook"], "https://pkg.go.dev/qrdx.dev/go/webhook"],
    ["/go?go-get=0", undefined, "https://pkg.go.dev/qrdx.dev/go"],
  ])("%s goes to the docs", async (url, path, location) => {
    const response = await get(url, path);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(location);
  });
});

describe("paths that can't be a Go package", () => {
  it.each([
    [[".."]],
    [[".hidden"]],
    [["a b"]],
    [["<script>"]],
    [["webhook", '"onload="x']],
    [Array.from({ length: 17 }, () => "a")],
  ])("%j is a 404", async (path) => {
    const response = await get("/go/x?go-get=1", path);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("<meta");
  });
});

describe("lib/go-import", () => {
  it("joins the package path", () => {
    expect(goPackagePath()).toBe("");
    expect(goPackagePath(["webhook"])).toBe("/webhook");
    expect(goPackagePath(["a", "b-c", "d_e.f~g"])).toBe("/a/b-c/d_e.f~g");
    expect(goPackagePath([".."])).toBeNull();
  });

  it("names the page after the package", () => {
    expect(goImportPage("/webhook")).toContain(
      "<title>qrdx.dev/go/webhook</title>",
    );
    expect(goImportPage("/webhook")).toContain(
      'href="https://pkg.go.dev/qrdx.dev/go/webhook"',
    );
    expect(goDocsUrl("")).toBe("https://pkg.go.dev/qrdx.dev/go");
  });
});

describe("the proxy", () => {
  it("doesn't run for /go on QRdx's own hosts, and takes it on a customer's domain", async () => {
    vi.resetModules();
    vi.doMock("@/lib/account/session-origin-server", () => ({
      getSessionAllowingHold: async () => null,
      isSessionHeld: async () => false,
    }));
    const { config } = await import("@/proxy");
    vi.doUnmock("@/lib/account/session-origin-server");
    const matches = (url: string, host: string) =>
      unstable_doesMiddlewareMatch({
        config,
        url: `https://${host}${url}`,
        headers: { host },
      });
    for (const url of ["/go", "/go/webhook", "/go?go-get=1", "/es/go"]) {
      expect(matches(url, "qrdx.dev")).toBe(false);
      expect(matches(url, "localhost:3000")).toBe(false);
      // A short link (and its path aliases) on a verified custom domain.
      expect(matches(url, "links.example.com")).toBe(true);
    }
  });
});
