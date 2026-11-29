// Settings → Integrations → <name>: Enable remembers, in this tab, which
// provider sign-in it started, and the page says "<name> didn't finish
// connecting" when the person is back without a connection. That happened
// with Zoho on 29 Nov 2026: signing in during the connect landed on Zoho's
// own account page, never on QRdx's callback.
// (app/(app)/settings/integrations/[slug]/components/connect-pending.ts)

import { describe, expect, it } from "vitest";
import {
  PENDING_MINUTES,
  rememberConnectStart,
  takeUnfinishedConnect,
} from "@/app/(app)/settings/integrations/[slug]/components/connect-pending";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    size: () => map.size,
  };
}

const T0 = Date.parse("2026-11-29T07:43:00.000Z");
const back = { returned: false, connected: false };

describe("an unfinished connect", () => {
  it("is reported when the person is back without a connection", () => {
    const storage = memoryStorage();
    rememberConnectStart(storage, "zoho-crm", T0);
    expect(
      takeUnfinishedConnect(storage, "zoho-crm", {
        ...back,
        now: T0 + 60_000,
      }),
    ).toBe(true);
  });

  it("is reported once", () => {
    const storage = memoryStorage();
    rememberConnectStart(storage, "zoho-crm", T0);
    takeUnfinishedConnect(storage, "zoho-crm", { ...back, now: T0 + 1000 });
    expect(
      takeUnfinishedConnect(storage, "zoho-crm", { ...back, now: T0 + 2000 }),
    ).toBe(false);
    expect(storage.size()).toBe(0);
  });

  it("isn't, when the callback came back with success or an error (which says why)", () => {
    for (const result of [
      { returned: true, connected: true },
      { returned: true, connected: false },
    ]) {
      const storage = memoryStorage();
      rememberConnectStart(storage, "zoho-crm", T0);
      expect(
        takeUnfinishedConnect(storage, "zoho-crm", {
          ...result,
          now: T0 + 1000,
        }),
      ).toBe(false);
      expect(storage.size()).toBe(0);
    }
  });

  it("isn't, when the integration is connected anyway", () => {
    const storage = memoryStorage();
    rememberConnectStart(storage, "zoho-crm", T0);
    expect(
      takeUnfinishedConnect(storage, "zoho-crm", {
        returned: false,
        connected: true,
        now: T0 + 1000,
      }),
    ).toBe(false);
  });

  it("isn't, on another integration's page, and that page leaves it be", () => {
    const storage = memoryStorage();
    rememberConnectStart(storage, "zoho-crm", T0);
    expect(
      takeUnfinishedConnect(storage, "hubspot", { ...back, now: T0 + 1000 }),
    ).toBe(false);
    expect(
      takeUnfinishedConnect(storage, "zoho-crm", { ...back, now: T0 + 2000 }),
    ).toBe(true);
  });

  it(`isn't, more than ${PENDING_MINUTES} minutes later`, () => {
    const storage = memoryStorage();
    rememberConnectStart(storage, "zoho-crm", T0);
    expect(
      takeUnfinishedConnect(storage, "zoho-crm", {
        ...back,
        now: T0 + PENDING_MINUTES * 60_000 + 1,
      }),
    ).toBe(false);
  });

  it("needs no storage: without it (or with one that throws) nothing is remembered or shown", () => {
    expect(() => rememberConnectStart(null, "zoho-crm", T0)).not.toThrow();
    expect(takeUnfinishedConnect(null, "zoho-crm", { ...back, now: T0 })).toBe(
      false,
    );
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => rememberConnectStart(broken, "zoho-crm", T0)).not.toThrow();
    expect(
      takeUnfinishedConnect(broken, "zoho-crm", { ...back, now: T0 }),
    ).toBe(false);
  });

  it("ignores a stored value that isn't one of its own", () => {
    const storage = memoryStorage();
    storage.setItem("qrdx:integration-connect-started", "not json");
    expect(
      takeUnfinishedConnect(storage, "zoho-crm", { ...back, now: T0 }),
    ).toBe(false);
  });
});
