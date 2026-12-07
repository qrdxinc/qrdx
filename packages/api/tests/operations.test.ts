// Every operation in apps/app/public/openapi.json, called through the client
// against the mock: the request must pass the document's schemas and the
// key rules, and the answer must come back in the documented shape.
import { describe, expect, it } from "vitest";
import { CASES, CODE_ID, exampleData } from "./cases";
import {
  operations,
  type RecordedCall,
  schemaValidator,
} from "./mock/mock-api";
import { setup } from "./support";

describe("every operation in the OpenAPI document", () => {
  it("has a case", () => {
    expect(CASES.map((entry) => entry.operationId).sort()).toEqual(
      operations.map((op) => op.operationId).sort()
    );
    expect(operations).toHaveLength(30);
  });

  it.each(CASES)("$operationId", async ({ operationId, auth, run, check }) => {
    const { qrdx, mock } = setup();
    const result = await run(qrdx);
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0] as RecordedCall;
    expect(call.operationId).toBe(operationId);
    if (auth === "key") {
      expect(call.headers.get("authorization")).toMatch(/^Bearer qrdx_/);
    } else {
      expect(call.headers.get("authorization")).toBeNull();
    }
    check(result, call);
  });
});

describe("calls that share an operation", () => {
  it("createMany sends a list and returns a list", async () => {
    const { qrdx, mock } = setup();
    const codes = await qrdx.codes.createMany(
      [
        { destinationUrl: "https://example.com/table-1" },
        { destinationUrl: "https://example.com/table-2", slug: "table-2" },
      ],
      { idempotencyKey: "batch-2026-12-07" }
    );
    expect(codes).toEqual(exampleData("createCodes", 201, "several"));
    const call = mock.calls[0] as RecordedCall;
    expect(Array.isArray(call.body)).toBe(true);
    expect(call.headers.get("idempotency-key")).toBe("batch-2026-12-07");
    expect(call.headers.get("prefer")).toBeNull();
  });

  it("createManyMinimal asks for minimal answers and returns CodeSummary values", async () => {
    const { qrdx, mock } = setup();
    const summaries = await qrdx.codes.createManyMinimal(
      [{ destinationUrl: "https://example.com/table-1" }],
      { idempotencyKey: "batch-2026-12-07" }
    );
    expect(summaries).toEqual(
      exampleData("createCodes", 201, "severalMinimal")
    );
    const call = mock.calls[0] as RecordedCall;
    expect(Array.isArray(call.body)).toBe(true);
    expect(call.headers.get("idempotency-key")).toBe("batch-2026-12-07");
    expect(call.headers.get("prefer")).toBe("return=minimal");
    expect(mock.problems).toEqual([]);
    // Exactly the 9 fields the server writes, valid against CodeSummary
    const summary = schemaValidator("CodeSummary");
    for (const item of summaries) {
      expect(Object.keys(item).sort()).toEqual(
        [
          "createdAt",
          "defaultShortLink",
          "destinationUrl",
          "id",
          "nfcLink",
          "shortLink",
          "slug",
          "status",
          "title",
        ].sort()
      );
      expect(summary(item), JSON.stringify(summary.errors)).toBe(true);
      expect(item).not.toHaveProperty("style");
    }
  });

  it("art.createPng asks for PNG and returns its bytes", async () => {
    const { qrdx, mock } = setup();
    const image = await qrdx.art.createPng({
      code: CODE_ID,
      prompt: "paper cut",
    });
    expect(image.contentType).toBe("image/png");
    expect(image.data.byteLength).toBeGreaterThan(0);
    expect(() => image.text()).toThrow(TypeError);
    expect(mock.calls[0]?.query).toEqual({ format: "png" });
  });

  it("render draws every format through GET /qr", async () => {
    const { qrdx, mock } = setup();
    const png = await qrdx.render("hello", { format: "png" });
    expect(png.contentType).toBe("image/png");
    const eps = await qrdx.render("hello", { format: "eps" });
    expect(eps.contentType).toBe("application/postscript");
    expect(typeof eps.text()).toBe("string");
    expect(mock.calls.map((call) => call.query.format)).toEqual(["png", "eps"]);
  });

  it("render takes the flat parameters, item and frame", async () => {
    const { qrdx, mock } = setup();
    await qrdx.render("hello", {
      fg: "155dfc",
      bg: "ffffff",
      body: "rounded",
      eye: "leaf",
      dot: "circle",
      level: "H",
      margin: 2,
      frame: "banner-bottom",
      frameText: "Scan me",
      logoIcon: "wifi",
    });
    await qrdx.render("hello", { item: "theme:ocean" });
    await qrdx.render("hello", { engineDefaults: false });
    const [flat, item, plain] = mock.calls as [
      RecordedCall,
      RecordedCall,
      RecordedCall,
    ];
    expect(flat.query).toMatchObject({
      fg: "155dfc",
      body: "rounded",
      frame: "banner-bottom",
      frameText: "Scan me",
      logoIcon: "wifi",
      margin: "2",
    });
    // An item brings its own design: the engine's defaults would override it
    expect(item.query).toEqual({ data: "hello", item: "theme:ocean" });
    expect(plain.query).toEqual({ data: "hello" });
  });

  it("render sends the key only with logoFileId", async () => {
    const { qrdx, mock } = setup();
    await qrdx.render("hello", { logoFileId: "a1b2c3d4e5f6g7h8i9j0k1l2" });
    expect(mock.calls[0]?.headers.get("authorization")).toMatch(/^Bearer /);
  });

  it("the image's Blob keeps the content type", async () => {
    const { qrdx } = setup();
    const image = await qrdx.render("hello");
    const blob = image.blob();
    expect(blob.type).toBe("image/svg+xml");
    expect(await blob.text()).toBe(image.text());
  });
});
