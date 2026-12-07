// @vitest-environment edge-runtime
// The client and the webhook check under the globals of Vercel's edge
// runtime (@edge-runtime/vm): its Request, Response, Headers, AbortController,
// TextEncoder and Web Crypto instead of Node's.
import { describe, expect, it } from "vitest";
import { Image, Page } from "../src/index";
import { constructEvent, signWebhook, verifyWebhook } from "../src/webhooks";
import { CODE_ID } from "./cases";
import { setup } from "./support";

describe("in the edge runtime", () => {
  it("runs with the edge runtime's globals", () => {
    expect((globalThis as { EdgeRuntime?: string }).EdgeRuntime).toBe(
      "edge-runtime"
    );
  });

  it("calls the API", async () => {
    const { qrdx, mock } = setup();
    const svg = await qrdx.render("https://qrdx.dev", {
      style: { fgColor: "#155dfc" },
    });
    expect(svg).toBeInstanceOf(Image);
    expect(svg.text()).toMatch(/^<svg/);
    expect(await qrdx.codes.list()).toBeInstanceOf(Page);
    expect(
      (await qrdx.codes.create({ destinationUrl: "https://example.com" })).id
    ).toBe(CODE_ID);
    expect(mock.calls).toHaveLength(3);
  });

  it("aborts a call", async () => {
    const { qrdx, mock } = setup();
    mock.queue("getCode", { hang: true });
    const controller = new AbortController();
    const call = qrdx.codes.get(CODE_ID, { signal: controller.signal });
    controller.abort();
    await expect(call).rejects.toMatchObject({ name: "AbortError" });
  });

  it("signs and verifies webhooks with its Web Crypto", async () => {
    // A vector signed with Node's crypto (tests/webhooks.test.ts)
    const body =
      '{"id":"evt_cm3x8c1a20001","type":"code.created","created_at":"2026-10-31T09:30:00.000Z","data":{"code":{"id":"cm3x7q2l40000"}}}';
    const header =
      "t=1793431800,v1=f90833848035708059c3c8d1a7bb3b1130b4c3fb6aa60322498eb5deb6674219";
    const now = 1_793_431_800;
    expect(await signWebhook(body, "whsec_test_4f1c", now)).toBe(header);
    expect(await verifyWebhook(body, header, "whsec_test_4f1c", { now })).toBe(
      true
    );
    expect(await verifyWebhook(body, header, "whsec_other", { now })).toBe(
      false
    );
    const event = await constructEvent(
      new TextEncoder().encode(body),
      header,
      "whsec_test_4f1c",
      {
        now,
      }
    );
    expect(event.type).toBe("code.created");
  });
});
