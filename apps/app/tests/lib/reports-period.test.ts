import { describe, expect, it } from "vitest";
import { reportCsv, reportPdf } from "@/lib/reports/files";
import {
  isReportDue,
  periodFor,
  previousMonth,
  previousWeek,
} from "@/lib/reports/period";

describe("scheduled report periods", () => {
  it("takes the previous UTC week and month", () => {
    const monday = new Date("2026-12-21T08:00:00.000Z");
    expect(previousWeek(monday)).toEqual({
      start: new Date("2026-12-14T00:00:00.000Z"),
      end: new Date("2026-12-21T00:00:00.000Z"),
    });
    expect(previousMonth(new Date("2026-12-01T08:00:00.000Z"))).toEqual({
      start: new Date("2026-11-01T00:00:00.000Z"),
      end: new Date("2026-12-01T00:00:00.000Z"),
    });
    expect(periodFor("weekly", monday).start.toISOString()).toBe(
      "2026-12-14T00:00:00.000Z",
    );
  });

  it("is due on Mondays and the 1st, once per period", () => {
    const monday = new Date("2026-12-21T08:00:00.000Z");
    expect(isReportDue("weekly", monday, null)).toBe(true);
    expect(
      isReportDue("weekly", monday, new Date("2026-12-14T08:00:00.000Z")),
    ).toBe(true);
    expect(
      isReportDue("weekly", monday, new Date("2026-12-21T07:00:00.000Z")),
    ).toBe(false);
    expect(
      isReportDue("weekly", new Date("2026-12-22T08:00:00.000Z"), null),
    ).toBe(false);
    const first = new Date("2026-12-01T08:00:00.000Z");
    expect(isReportDue("monthly", first, null)).toBe(true);
    expect(isReportDue("monthly", monday, null)).toBe(false);
  });
});

describe("scheduled report files", () => {
  const numbers = {
    workspaceName: "Acme",
    periodLabel: "2026-12-14 – 2026-12-21",
    scans: 12,
    uniqueVisitors: 8,
    newCodes: 1,
    formResponses: 2,
    topCodes: [{ label: "Menu", scans: 9 }],
    topCountries: [{ country: "US", scans: 7 }],
  };

  it("writes CSV rows for the totals and the tops", () => {
    const csv = reportCsv(numbers);
    expect(csv).toContain("scans,12");
    expect(csv).toContain("code:Menu,9");
    expect(csv).toContain("country:US,7");
  });

  it("writes a PDF that starts with the PDF header", () => {
    const pdf = reportPdf(numbers).toString("utf8");
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("Acme");
    expect(pdf).toContain("%%EOF");
  });
});
