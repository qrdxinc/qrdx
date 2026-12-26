// The public types, checked by the compiler (vitest's typecheck runs tsc on
// this file): methods return the readable names, unions narrow, and wrong
// input doesn't compile.
import { describe, expectTypeOf, it } from "vitest";
import {
  type APIError,
  type Barcode,
  type BrandKit,
  type Code,
  type CodeStatus,
  type CodeSummary,
  type ColorConfig,
  type CommunityItem,
  type CreatedHook,
  type Deleted,
  type Hook,
  type HookEvent,
  type Image,
  type LinearGradient,
  type Page,
  type PalettePaint,
  type Profile,
  Qrdx,
  RateLimitError,
  type ScanAnalytics,
  type ScanEvent,
  type SolidColor,
  type Style,
  type Theme,
  type WebhookEvent,
} from "../src/index";
import { constructEvent, verifyWebhook } from "../src/webhooks";

const qrdx = new Qrdx({ apiKey: "qrdx_test" });

describe("CodeSummary", () => {
  it("has the 9 fields a minimal answer has, and none of a Code's others", () => {
    expectTypeOf<keyof CodeSummary>().toEqualTypeOf<
      | "id"
      | "slug"
      | "shortLink"
      | "defaultShortLink"
      | "nfcLink"
      | "destinationUrl"
      | "title"
      | "status"
      | "createdAt"
    >();
    expectTypeOf<CodeSummary>().not.toHaveProperty("style");
    expectTypeOf<CodeSummary>().not.toHaveProperty("scanCount");
    expectTypeOf<CodeSummary>().not.toHaveProperty("updatedAt");
  });
});

describe("method results", () => {
  it("are the readable types", () => {
    expectTypeOf(qrdx.codes.get).returns.resolves.toEqualTypeOf<Code>();
    expectTypeOf(qrdx.codes.list).returns.resolves.toEqualTypeOf<Page<Code>>();
    expectTypeOf(qrdx.codes.create).returns.resolves.toEqualTypeOf<Code>();
    expectTypeOf(qrdx.codes.createMany).returns.resolves.toEqualTypeOf<
      Code[]
    >();
    expectTypeOf(qrdx.codes.createManyMinimal).returns.resolves.toEqualTypeOf<
      CodeSummary[]
    >();
    expectTypeOf(qrdx.codes.delete).returns.resolves.toEqualTypeOf<Deleted>();
    expectTypeOf(
      qrdx.codes.scans
    ).returns.resolves.toEqualTypeOf<ScanAnalytics>();
    expectTypeOf(qrdx.codes.iterate).returns.toEqualTypeOf<
      AsyncGenerator<Code, void, undefined>
    >();
    expectTypeOf(qrdx.codes.iterateScanEvents).returns.toEqualTypeOf<
      AsyncGenerator<ScanEvent, void, undefined>
    >();
    expectTypeOf(qrdx.hooks.list).returns.resolves.toEqualTypeOf<Hook[]>();
    expectTypeOf(
      qrdx.hooks.create
    ).returns.resolves.toEqualTypeOf<CreatedHook>();
    expectTypeOf(qrdx.hooks.delete).returns.resolves.toEqualTypeOf<void>();
    expectTypeOf(qrdx.hooks.samples).returns.resolves.toEqualTypeOf<
      WebhookEvent[]
    >();
    expectTypeOf(qrdx.hooks.triggerSamples).returns.resolves.toEqualTypeOf<
      WebhookEvent[]
    >();
    expectTypeOf(
      qrdx.hooks.subscribeTrigger
    ).returns.resolves.toEqualTypeOf<CreatedHook>();
    expectTypeOf(
      qrdx.hooks.unsubscribeTrigger
    ).returns.resolves.toEqualTypeOf<void>();
    expectTypeOf(qrdx.actions.run).returns.resolves.toEqualTypeOf<unknown>();
    expectTypeOf(qrdx.themes.get).returns.resolves.toEqualTypeOf<Theme>();
    expectTypeOf(
      qrdx.themes.brandKit
    ).returns.resolves.toEqualTypeOf<BrandKit>();
    expectTypeOf(qrdx.me).returns.resolves.toEqualTypeOf<Profile>();
    expectTypeOf(qrdx.render).returns.resolves.toEqualTypeOf<Image>();
    expectTypeOf(qrdx.barcodes.render).returns.resolves.toEqualTypeOf<Image>();
    expectTypeOf(qrdx.barcodes.list).returns.resolves.toEqualTypeOf<
      Page<Barcode>
    >();
    expectTypeOf(qrdx.community.iterate).returns.toEqualTypeOf<
      AsyncGenerator<CommunityItem, void, undefined>
    >();
    expectTypeOf(qrdx.art.createPng).returns.resolves.toEqualTypeOf<Image>();
    expectTypeOf(verifyWebhook).returns.resolves.toEqualTypeOf<boolean>();
    expectTypeOf(constructEvent).returns.resolves.toEqualTypeOf<WebhookEvent>();
  });

  it("are the API's fields", async () => {
    const code = await qrdx.codes.get("c1");
    expectTypeOf(code.shortLink).toEqualTypeOf<string>();
    expectTypeOf(code.status).toEqualTypeOf<CodeStatus>();
    expectTypeOf<CodeStatus>().toEqualTypeOf<
      "active" | "archived" | "disabled"
    >();
    expectTypeOf(code.defaultShortLink).toEqualTypeOf<string | null>();
    const image = await qrdx.render("hello");
    expectTypeOf(image.data).toEqualTypeOf<Uint8Array>();
    expectTypeOf(image.text).returns.toEqualTypeOf<string>();
  });
});

describe("unions narrow", () => {
  it("narrows a colour by its type", () => {
    const narrow = (color: ColorConfig) => {
      if (typeof color === "string") {
        expectTypeOf(color).toEqualTypeOf<string>();
      } else if (color.type === "solid") {
        expectTypeOf(color).toEqualTypeOf<SolidColor>();
      } else if (color.type === "linear") {
        expectTypeOf(color).toEqualTypeOf<LinearGradient>();
        expectTypeOf(color.stops).toBeArray();
      } else if (color.type === "palette") {
        expectTypeOf(color).toEqualTypeOf<PalettePaint>();
      } else if (color.type === "image") {
        expectTypeOf(color.src).toEqualTypeOf<string>();
      }
    };
    expectTypeOf(narrow).toBeFunction();
  });

  it("narrows events and errors", () => {
    const onEvent = (event: WebhookEvent) => {
      expectTypeOf(event.type).toEqualTypeOf<HookEvent>();
      if (event.type === "scan.created") {
        expectTypeOf(event.type).toEqualTypeOf<"scan.created">();
      }
    };
    const onError = (error: unknown) => {
      if (error instanceof RateLimitError) {
        expectTypeOf(error).toExtend<APIError>();
        expectTypeOf(error.retryAfter).toEqualTypeOf<number | undefined>();
        expectTypeOf(error.status).toEqualTypeOf<number>();
      }
    };
    expectTypeOf(onEvent).toBeFunction();
    expectTypeOf(onError).toBeFunction();
  });
});

describe("wrong input doesn't compile", () => {
  it("checks bodies, enums and options", () => {
    const style: Style = {
      bodyPattern: "rounded",
      fgColor: { type: "solid", color: "#000" },
    };
    expectTypeOf(style).toExtend<Style>();
    const calls = () => {
      // @ts-expect-error destinationUrl is required
      qrdx.codes.create({ title: "No destination" });
      // @ts-expect-error not an event
      qrdx.hooks.samples("scan.deleted");
      // @ts-expect-error not a format GET /qr draws
      qrdx.render("hello", { format: "jpeg" });
      // @ts-expect-error not a dot pattern
      qrdx.render("hello", { style: { bodyPattern: "hexagons" } });
      // @ts-expect-error status is active, archived or all
      qrdx.codes.list({ status: "deleted" });
      // @ts-expect-error barcodes need a format
      qrdx.barcodes.render({ data: "4006381333931" });
      qrdx.codes.createMany([{ destinationUrl: "https://e.com" }], {
        // @ts-expect-error a minimal answer has its own call, createManyMinimal
        minimal: true,
      });
    };
    expectTypeOf(calls).toBeFunction();
  });
});
