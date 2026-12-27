// One call per operation in apps/app/public/openapi.json, with what it must
// send and get back. tests/operations.test.ts runs each against the mock;
// tests/client.test.ts uses them for the key rules.
import { expect } from "vitest";
import { Image, Page, type Qrdx } from "../src/index";
import { example, type RecordedCall } from "./mock/mock-api";
import { UUID } from "./support";

export const CODE_ID = "cm5code0spring0menu00001";

export interface Case {
  operationId: string;
  /** What the call must send: "key" or "none" for Authorization. */
  auth: "key" | "none";
  run: (qrdx: Qrdx) => Promise<unknown>;
  check: (result: any, call: RecordedCall) => void;
}

export const exampleData = (
  operationId: string,
  status: number,
  name?: string
) => (example(operationId, status, name) as { data: unknown }).data;

export const CASES: Case[] = [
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
    run: (qrdx) =>
      qrdx.codes.list({ status: "all", q: "menu", limit: 10, offset: 0 }),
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
      expect(call.query).toEqual({
        status: "all",
        q: "menu",
        limit: "10",
        offset: "0",
      });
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
    operationId: "getCodeHealth",
    auth: "key",
    run: (qrdx) => qrdx.codes.health({ severity: "critical", limit: 10 }),
    check: (report, call) => {
      expect(report).toEqual(exampleData("getCodeHealth", 200));
      expect(call.query).toEqual({ severity: "critical", limit: "10" });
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
      expect(call.pathParams).toEqual({
        id: CODE_ID,
        aliasId: "cm5alias0000000000000001",
      });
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
    operationId: "getTriggerSamples",
    auth: "key",
    run: (qrdx) => qrdx.hooks.triggerSamples("new_scan"),
    check: (samples) => {
      expect(samples).toEqual(example("getTriggerSamples", 200, "new_scan"));
    },
  },
  {
    operationId: "subscribeTrigger",
    auth: "key",
    run: (qrdx) =>
      qrdx.hooks.subscribeTrigger("new_scan", "https://hooks.example.com/qrdx"),
    check: (hook, call) => {
      expect(hook).toEqual(example("subscribeTrigger", 201, "created"));
      expect(call.body).toEqual({
        target_url: "https://hooks.example.com/qrdx",
      });
    },
  },
  {
    operationId: "unsubscribeTrigger",
    auth: "key",
    run: (qrdx) =>
      qrdx.hooks.unsubscribeTrigger("new_scan", "cm5hook00000000000000001"),
    check: (result) => {
      expect(result).toBeUndefined();
    },
  },
  {
    operationId: "runAction",
    auth: "key",
    run: (qrdx) =>
      qrdx.actions.run("create_dynamic_code", {
        destinationUrl: "https://example.com/menu",
        title: "Spring menu",
      }),
    check: (code, call) => {
      expect(code).toEqual(exampleData("runAction", 201, "created"));
      expect(call.body).toEqual({
        destinationUrl: "https://example.com/menu",
        title: "Spring menu",
      });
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
    operationId: "getBrandKit",
    auth: "key",
    run: (qrdx) => qrdx.themes.brandKit(),
    check: (kit) => {
      expect(kit).toEqual(exampleData("getBrandKit", 200));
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
    run: (qrdx) =>
      qrdx.barcodes.list({ status: "trash", format: "ean13", limit: 20 }),
    check: (page: Page<unknown>, call) => {
      expect(page.data).toEqual(exampleData("listBarcodes", 200));
      expect(call.query).toEqual({
        status: "trash",
        format: "ean13",
        limit: "20",
      });
    },
  },
  {
    operationId: "createBarcode",
    auth: "key",
    run: (qrdx) =>
      qrdx.barcodes.create({
        format: "ean13",
        value: "4006381333931",
        title: "Shelf label",
      }),
    check: (barcode, call) => {
      expect(barcode).toEqual(exampleData("createBarcode", 201));
      expect(call.body).toEqual({
        format: "ean13",
        value: "4006381333931",
        title: "Shelf label",
      });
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
    run: (qrdx) =>
      qrdx.barcodes.update("cm5barcode00000000000001", { title: "Aisle 4" }),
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
    run: (qrdx) =>
      qrdx.barcodes.image("cm5barcode00000000000001", {
        type: "eps",
        scale: 2,
      }),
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
