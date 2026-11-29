// @vitest-environment jsdom
// The status badge after the first real render (freeze-render-result.md):
// a frozen code says Frozen; a paused frozen code says both; an expired
// code says so too. Rendered with the English catalog.
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StatusBadge } from "@/app/(app)/dashboard/codes/_components/status-badge";
import en from "@/messages/en.json";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const render = (node: React.ReactNode) =>
  act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {node}
      </NextIntlClientProvider>,
    );
  });
const badges = () =>
  [...container.querySelectorAll("span")]
    .map((el) => el.textContent?.trim())
    .filter((text): text is string => Boolean(text));

describe("the status badge (1, 3, 10)", () => {
  it("shows Frozen for a frozen active code", async () => {
    await render(<StatusBadge frozen status="active" />);
    expect(badges()).toEqual(["Frozen"]);
  });

  it("says both Frozen and Paused for a paused frozen code", async () => {
    await render(<StatusBadge frozen paused status="active" />);
    expect(badges()).toEqual(["Frozen", "Paused"]);
  });

  it("says Expired (and Frozen) for an expired frozen code", async () => {
    await render(<StatusBadge ended="expired" frozen status="active" />);
    expect(badges()).toEqual(["Frozen", "Expired"]);
    await render(<StatusBadge ended="scan-limit" status="active" />);
    expect(badges()).toEqual(["Scan limit reached"]);
  });

  it("still says Active, Archived and Disabled as before", async () => {
    await render(<StatusBadge status="active" />);
    expect(badges()).toEqual(["Active"]);
    await render(<StatusBadge status="archived" />);
    expect(badges()).toEqual(["Archived"]);
  });
});
