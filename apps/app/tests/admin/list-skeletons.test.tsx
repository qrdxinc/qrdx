// @vitest-environment jsdom
// The admin lists' loading states draw the page's own list: the abuse page's
// report rows (not a table, so nothing changes shape when the reports
// arrive), and the tables mark the same columns data-wide as their pages, so
// those go between 1024 and 1279 px in the skeleton too. The report row's
// actions and the new-account check are stubbed: they import server actions
// and the database client.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/admin/abuse/report-actions", () => ({
  ReportActions: () => <button type="button">Dismiss</button>,
}));
vi.mock("@/lib/safety/velocity", () => ({ isNewAccount: () => false }));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("admin list skeletons", () => {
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

  const wideHeads = () =>
    [...container.querySelectorAll("th")]
      .filter((th) => th.hasAttribute("data-wide"))
      .map((th) => th.textContent);

  it("draws the abuse page's report rows, not a table", async () => {
    const { default: AbuseLoading } = await import(
      "@/app/(app)/admin/abuse/loading"
    );
    await act(async () => root.render(<AbuseLoading />));
    expect(
      container.querySelectorAll("ul.qad-reports > li.qad-report"),
    ).toHaveLength(6);
    expect(container.querySelector("table")).toBeNull();
  });

  it("marks the codes list's Created column wide, as the page does", async () => {
    const { default: CodesLoading } = await import(
      "@/app/(app)/admin/codes/loading"
    );
    await act(async () => root.render(<CodesLoading />));
    expect(wideHeads()).toEqual(["Created"]);
    const cells = container.querySelectorAll("tbody tr:first-child td");
    expect(cells[4]?.hasAttribute("data-wide")).toBe(true);
  });

  it("marks the audit log's Details column wide, as the page does", async () => {
    const { default: AuditLogLoading } = await import(
      "@/app/(app)/admin/audit-log/loading"
    );
    await act(async () => root.render(<AuditLogLoading />));
    expect(wideHeads()).toEqual(["Details"]);
  });
});
