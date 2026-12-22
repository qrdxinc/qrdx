// @vitest-environment jsdom
// The "New" tag on the site's chrome (config/navigation.ts `newUntil`): QR
// Sekai wears it in the Product menu, the mobile menu and the footer until
// the end of its date (UTC) and never after, and the tag shows only in the
// browser after hydration (never in server markup, so a static page that
// outlives the date can't show a stale tag or mismatch).
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { NavNewTag } from "@/components/nav-new-tag";
import {
  FOOTER_COLUMNS,
  isNewUntil,
  mobileGroups,
  PRODUCT_CARDS,
} from "@/config/navigation";
import en from "@/messages/en.json";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const UNTIL = "2027-01-31";
const LAST_MOMENT = new Date("2027-01-31T23:59:59Z");
const DAY_AFTER = new Date("2027-02-01T00:00:00Z");

describe("isNewUntil", () => {
  it("is new through its last day (UTC) and not the day after", () => {
    expect(isNewUntil(UNTIL, new Date("2026-12-15T09:00:00Z"))).toBe(true);
    expect(isNewUntil(UNTIL, LAST_MOMENT)).toBe(true);
    expect(isNewUntil(UNTIL, DAY_AFTER)).toBe(false);
  });

  it("is never new without a date", () => {
    expect(isNewUntil(undefined, LAST_MOMENT)).toBe(false);
  });
});

describe("QR Sekai in the chrome", () => {
  it("is a Product card right after AI QR art, new until the end of January 2027", () => {
    const keys = PRODUCT_CARDS.map((card) => card.key);
    expect(keys.indexOf("qrScenes")).toBe(keys.indexOf("aiArt") + 1);
    expect(PRODUCT_CARDS[keys.indexOf("qrScenes")]).toMatchObject({
      href: "/sekai",
      art: "scenes",
      newUntil: UNTIL,
    });
  });

  it("keeps its date in the mobile menu and the footer's product column", () => {
    const product = mobileGroups().find((group) => group.id === "product");
    expect(
      product?.links.find((link) => link.key === "qrScenes"),
    ).toMatchObject({ href: "/sekai", newUntil: UNTIL });
    const footer = FOOTER_COLUMNS.find((column) => column.key === "product");
    expect(footer?.links.find((link) => link.key === "qrScenes")).toMatchObject(
      { href: "/sekai", newUntil: UNTIL },
    );
  });

  it("has its name, QR Sekai, and a promise in plain words", () => {
    expect(en.footer.links.qrScenes).toBe("QR Sekai");
    expect(en.nav.items.qrScenes.description).toBeTruthy();
    expect(en.nav.items.qrScenes.short).toBeTruthy();
  });

  it("dates every New tag with a real day", () => {
    const dates = [
      ...PRODUCT_CARDS,
      ...FOOTER_COLUMNS.flatMap((column) => column.links),
    ].flatMap((link) => (link.newUntil ? [link.newUntil] : []));
    expect(dates.length).toBeGreaterThan(0);
    for (const date of dates) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(
        date,
      );
    }
  });
});

describe("NavNewTag", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
  });

  const mount = (now: Date, plain = false) => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root?.render(
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          <NavNewTag newUntil={UNTIL} now={now} plain={plain} />
        </NextIntlClientProvider>,
      );
    });
    return host;
  };

  it("shows the tag in the browser through the last day", () => {
    const tag = mount(LAST_MOMENT).querySelector("[data-new-tag]");
    expect(tag?.textContent).toBe(en.common.newTag);
    expect(tag?.className).toContain("qx-cm-new");
  });

  it("shows nothing from the day after", () => {
    expect(mount(DAY_AFTER).textContent).toBe("");
  });

  it("has a plain form for the footer, without the box", () => {
    const tag = mount(LAST_MOMENT, true).querySelector("[data-new-tag]");
    expect(tag?.textContent).toBe(en.common.newTag);
    expect(tag?.className).not.toContain("qx-cm-new");
    expect(tag?.className).toContain("bg-transparent");
  });

  it("renders nothing on the server, so a static page never mismatches", () => {
    expect(
      renderToStaticMarkup(
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          <NavNewTag newUntil={UNTIL} now={LAST_MOMENT} />
        </NextIntlClientProvider>,
      ),
    ).toBe("");
  });
});
