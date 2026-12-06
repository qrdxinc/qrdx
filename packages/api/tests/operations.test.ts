// Every operation in apps/app/public/openapi.json, called through the client
// against the mock: the request must pass the document's schemas and the
// key rules, and the answer must come back in the documented shape.
import { describe, expect, it } from "vitest";
import { Image, Page, type Qrdx } from "../src/index";
import { example, operations, type RecordedCall } from "./mock/mock-api";
import { setup, UUID } from "./support";

const CODE_ID = "cm5code0spring0menu00001";

interface Case {
  operationId: string;
  /** What the call must send: "key" or "none" for Authorization. */
  auth: "key" | "none";
  run: (qrdx: Qrdx) => Promise<unknown>;
  check: (result: any, call: RecordedCall) => void;
}

const exampleData = (operationId: string, status: number, name?: string) =>
  (example(operationId, status, name) as { data: unknown }).data;

const CASES: Case[] = [
  {
    operationId: "getQrImage",
    auth: "none",
    run: (qrdx) =>
      qrdx.render("https://qrdx.dev", {
        format: "svg",
        size: 256,
        style: { fgColor: "#155dfc" },
      }),
    check: (image: Image, call) => {
      expect(image).toBeInstanceOf(Image);
      expect(image.contentType).toBe("image/svg+xml");
      expect(image.text()).toMatch(/^<svg/);
      expect(call.query.data).toBe("https://qrdx.dev");
      expect(call.query.size).toBe("256");
      expect(JSON.parse(call.query.style ?? "")).toEqual({
        bodyPattern: "circle",
        cornerEyePattern: "gear",
        cornerEyeDotPattern: "circle",
        margin: 0,
        level: "Q",
        fgColor: "#155dfc",
      });
    },
  },
  {
    operationId: "listCommunityItems",
    auth: "none",
    run: (qrdx) => qrdx.community.list({ type: "frame", q: "wifi", limit: 2 }),
    check: (page: Page<unknown>, call) => {
      expect(page).toBeInstanceOf(Page);
      expect(page.data).toEqual(exampleData("listCommunityItems", 200));
      expect(call.query).toEqual({ type: "frame", q: "wifi", limit: "2" });
    },
  },
  {
    operationId: "getCommunityItem",
    auth: "none",
    run: (qrdx) => qrdx.community.get("frame:wifi-card"),
    check: (item, call) => {
      expect(item).toEqual(exampleData("getCommunityItem", 200));
      expect(call.url.pathname).toBe("/v1/community/items/frame%3Awifi-card");
      expect(call.pathParams.id).toBe("frame:wifi-card");
    },
  },
  {
    operationId: "listCodes",
    auth: "key",
    run: (qrdx) => qrdx.codes.list({ status: "all", q: "menu", limit: 10, offset: 0 }),
    check: (page: Page<unknown>, call) => {
      const body = example("listCodes", 200) as {
        data: unknown[];
        pagination: { total: number; limit: number; offset: number };
      };
      expect(page.data).toEqual(body.data);
      expect(page.total).toBe(body.pagination.total);
      expect(page.limit).toBe(body.pagination.limit);
      expect(page.offset).toBe(body.pagination.offset);
      expect([...page]).toEqual(body.data);
      expect(call.query).toEqual({ status: "all", q: "menu", limit: "10", offset: "0" });
    },
  },
  {
    operationId: "createCodes",
    auth: "key",
    run: (qrdx) =>
      qrdx.codes.create({
        destinationUrl: "https://example.com/menu",
        title: "Spring menu",
        style: { fgColor: "#155dfc", bodyPattern: "rounded" },
      }),
    check: (code, call) => {
      expect(code).toEqual(exampleData("createCodes", 201, "one"));
      expect(call.body).toEqual({
        destinationUrl: "https://example.com/menu",
        title: "Spring menu",
        style: { fgColor: "#155dfc", bodyPattern: "rounded" },
      });
      expect(call.headers.get("idempotency-key")).toMatch(UUID);
      expect(call.headers.get("prefer")).toBeNull();
    },
  },
  {
    operationId: "getCode",
    auth: "key",
    run: (qrdx) => qrdx.codes.get(CODE_ID),
    check: (code, call) => {
      expect(code).toEqual(exampleData("getCode", 200));
      expect(call.pathParams.id).toBe(CODE_ID);
    },
  },
  {
    operationId: "updateCode",
    auth: "key",
    run: (qrdx) =>
      qrdx.codes.update(CODE_ID, {
        destinationUrl: "https://example.com/summer",
        title: null,
        archived: false,
      }),
    check: (code, call) => {
      expect(code).toEqual(exampleData("updateCode", 200));
      expect(call.body).toEqual({
        destinationUrl: "https://example.com/summer",
        title: null,
        archived: false,
      });
    },
  },
  {
    operationId: "deleteCode",
    auth: "key",
    run: (qrdx) => qrdx.codes.delete(CODE_ID),
    check: (deleted) => {
      expect(deleted).toEqual(exampleData("deleteCode", 200));
    },
  },
  {
    operationId: "getCodeScans",
    auth: "key",
    run: (qrdx) =>
      qrdx.codes.scans(CODE_ID, {
        range: "30d",
        limit: 5,
        before: "2026-12-01T00:00:00.000Z",
      }),
    check: (analytics, call) => {
      expect(analytics).toEqual(exampleData("getCodeScans", 200));
      expect(call.query).toEqual({
        range: "30d",
        limit: "5",
        before: "2026-12-01T00:00:00.000Z",
      });
    },
  },
  {
    operationId: "listCodeAliases",
    auth: "key",
    run: (qrdx) => qrdx.aliases.list(CODE_ID),
    check: (aliases) => {
      expect(aliases).toEqual(exampleData("listCodeAliases", 200));
    },
  },
  {
    operationId: "addCodeAlias",
    auth: "key",
    run: (qrdx) => qrdx.aliases.add(CODE_ID, "/r/abc"),
    check: (alias, call) => {
      expect(alias).toEqual(exampleData("addCodeAlias", 201));
      expect(call.body).toEqual({ path: "/r/abc" });
    },
  },
  {
    operationId: "deleteCodeAlias",
    auth: "key",
    run: (qrdx) => qrdx.aliases.delete(CODE_ID, "cm5alias0000000000000001"),
    check: (deleted, call) => {
      expect(deleted).toEqual(exampleData("deleteCodeAlias", 200));
      expect(call.pathParams).toEqual({ id: CODE_ID, aliasId: "cm5alias0000000000000001" });
    },
  },
  {
    operationId: "createConversion",
    auth: "key",
    run: (qrdx) =>
      qrdx.conversions.create({
        code: CODE_ID,
        name: "purchase",
        value: 49.9,
        currency: "EUR",
        id: "order_1042",
        metadata: { plan: "pro", seats: 3 },
      }),
    check: (conversion, call) => {
      expect(conversion).toEqual(example("createConversion", 201));
      expect(call.body).toMatchObject({ code: CODE_ID, id: "order_1042" });
    },
  },
  {
    operationId: "listHooks",
    auth: "key",
    run: (qrdx) => qrdx.hooks.list(),
    check: (hooks) => {
      expect(hooks).toEqual(exampleData("listHooks", 200));
    },
  },
  {
    operationId: "createHook",
    auth: "key",
    run: (qrdx) =>
      qrdx.hooks.create({
        targetUrl: "https://example.com/hooks/qrdx",
        events: ["scan.created", "code.updated"],
      }),
    check: (hook, call) => {
      expect(hook).toEqual(example("createHook", 201));
      expect(call.body).toEqual({
        target_url: "https://example.com/hooks/qrdx",
        events: ["scan.created", "code.updated"],
      });
    },
  },
  {
    operationId: "getHook",
    auth: "key",
    run: (qrdx) => qrdx.hooks.get("cm5hook00000000000000001"),
    check: (hook) => {
      expect(hook).toEqual(exampleData("getHook", 200));
    },
  },
  {
    operationId: "deleteHook",
    auth: "key",
    run: (qrdx) => qrdx.hooks.delete("cm5hook00000000000000001"),
    check: (result) => {
      expect(result).toBeUndefined();
    },
  },
  {
    operationId: "getHookSamples",
    auth: "key",
    run: (qrdx) => qrdx.hooks.samples("scan.created"),
    check: (samples, call) => {
      expect(samples).toEqual(example("getHookSamples", 200, "scan.created"));
      expect(call.query).toEqual({ event: "scan.created" });
    },
  },
  {
    operationId: "getProfile",
    auth: "key",
    run: (qrdx) => qrdx.me(),
    check: (profile) => {
      expect(profile).toEqual(exampleData("getProfile", 200));
    },
  },
  {
    operationId: "listThemes",
    auth: "key",
    run: (qrdx) => qrdx.themes.list(),
    check: (themes) => {
      expect(themes).toEqual(exampleData("listThemes", 200));
    },
  },
  {
    operationId: "getTheme",
    auth: "key",
    run: (qrdx) => qrdx.themes.get("cm5theme0000000000000001"),
    check: (theme, call) => {
      expect(theme).toEqual(exampleData("getTheme", 200));
      expect(call.pathParams.themeId).toBe("cm5theme0000000000000001");
    },
  },
  {
    operationId: "getBarcodeImage",
    auth: "none",
    run: (qrdx) =>
      qrdx.barcodes.render({
        format: "ean13",
        data: "4006381333931",
        type: "png",
        scale: 3,
        quietZone: 10,
        text: false,
        rotate: 90,
      }),
    check: (image: Image, call) => {
      expect(image.contentType).toBe("image/png");
      expect(call.query).toEqual({
        format: "ean13",
        data: "4006381333931",
        type: "png",
        scale: "3",
        quietZone: "10",
        text: "false",
        rotate: "90",
      });
    },
  },
  {
    operationId: "createBarcodeImage",
    auth: "none",
    run: (qrdx) =>
      qrdx.barcodes.render({
        method: "POST",
        format: "gs1-128",
        data: "(01)09521234543213(3103)000123",
        text: true,
        rotate: 0,
      }),
    check: (image: Image, call) => {
      expect(image.contentType).toBe("image/svg+xml");
      expect(image.text()).toMatch(/<svg/);
      expect(call.body).toEqual({
        format: "gs1-128",
        data: "(01)09521234543213(3103)000123",
        text: true,
        rotate: 0,
      });
    },
  },
  {
    operationId: "listBarcodes",
    auth: "key",
    run: (qrdx) => qrdx.barcodes.list({ status: "trash", format: "ean13", limit: 20 }),
    check: (page: Page<unknown>, call) => {
      expect(page.data).toEqual(exampleData("listBarcodes", 200));
      expect(call.query).toEqual({ status: "trash", format: "ean13", limit: "20" });
    },
  },
  {
    operationId: "createBarcode",
    auth: "key",
    run: (qrdx) =>
      qrdx.barcodes.create({ format: "ean13", value: "4006381333931", title: "Shelf label" }),
    check: (barcode, call) => {
      expect(barcode).toEqual(exampleData("createBarcode", 201));
      expect(call.body).toEqual({ format: "ean13", value: "4006381333931", title: "Shelf label" });
    },
  },
  {
    operationId: "getBarcode",
    auth: "key",
    run: (qrdx) => qrdx.barcodes.get("cm5barcode00000000000001"),
    check: (barcode) => {
      expect(barcode).toEqual(exampleData("getBarcode", 200));
    },
  },
  {
    operationId: "updateBarcode",
    auth: "key",
    run: (qrdx) => qrdx.barcodes.update("cm5barcode00000000000001", { title: "Aisle 4" }),
    check: (barcode, call) => {
      expect(barcode).toEqual(exampleData("updateBarcode", 200));
      expect(call.body).toEqual({ title: "Aisle 4" });
    },
  },
  {
    operationId: "deleteBarcode",
    auth: "key",
    run: (qrdx) => qrdx.barcodes.delete("cm5barcode00000000000001"),
    check: (deleted) => {
      expect(deleted).toEqual(exampleData("deleteBarcode", 200));
    },
  },
  {
    operationId: "getSavedBarcodeImage",
    auth: "key",
    run: (qrdx) => qrdx.barcodes.image("cm5barcode00000000000001", { type: "eps", scale: 2 }),
    check: (image: Image, call) => {
      expect(image.contentType).toBe("application/postscript");
      expect(call.query).toEqual({ type: "eps", scale: "2" });
    },
  },
  {
    operationId: "createArt",
    auth: "key",
    run: (qrdx) =>
      qrdx.art.create({
        text: "https://example.com/menu",
        prompt: "a lantern-lit night market",
        visibility: 3,
      }),
    check: (art, call) => {
      expect(art).toEqual(example("createArt", 200));
      expect(call.query).toEqual({});
    },
  },
];

describe("every operation in the OpenAPI document", () => {
  it("has a case", () => {
    expect(CASES.map((entry) => entry.operationId).sort()).toEqual(
      operations.map((op) => op.operationId).sort(),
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
      { idempotencyKey: "batch-2026-12-07", minimal: true },
    );
    expect(codes).toEqual(exampleData("createCodes", 201, "several"));
    const call = mock.calls[0] as RecordedCall;
    expect(Array.isArray(call.body)).toBe(true);
    expect(call.headers.get("idempotency-key")).toBe("batch-2026-12-07");
    expect(call.headers.get("prefer")).toBe("return=minimal");
  });

  it("art.createPng asks for PNG and returns its bytes", async () => {
    const { qrdx, mock } = setup();
    const image = await qrdx.art.createPng({ code: CODE_ID, prompt: "paper cut" });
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
    const [flat, item, plain] = mock.calls as [RecordedCall, RecordedCall, RecordedCall];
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
