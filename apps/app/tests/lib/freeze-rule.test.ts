// The kept/frozen rule for a Free workspace over its code limit
// (lib/freeze/rule.ts): only workspaces whose paid plan ended on or after
// the effective date, only on Free with a finite limit, only past the
// limit; the owner's choices first, then most scans, newest on a tie.
import { describe, expect, it } from "vitest";
import {
  FREEZE_EFFECTIVE_AT,
  FREEZE_EFFECTIVE_DATE,
  FREEZE_EFFECTIVE_DATE_LABEL,
  type FreezeCode,
  freezeApplies,
  splitKeptAndFrozen,
} from "@/lib/freeze/rule";

const DAY = 24 * 60 * 60 * 1000;
const before = new Date(FREEZE_EFFECTIVE_AT.getTime() - DAY);
const after = new Date(FREEZE_EFFECTIVE_AT.getTime() + DAY);

function code(
  id: string,
  scanCount: number,
  {
    createdAt = new Date("2026-11-01T00:00:00Z"),
    keptOnFreeAt = null,
  }: Partial<Pick<FreezeCode, "createdAt" | "keptOnFreeAt">> = {},
): FreezeCode {
  return { id, scanCount, createdAt, keptOnFreeAt };
}

const base = { plan: "free" as const, limit: 2, movedToFreeAt: after };

describe("the effective date", () => {
  it("is one exported constant, a UTC day, written as copy writes it", () => {
    expect(FREEZE_EFFECTIVE_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(FREEZE_EFFECTIVE_AT.toISOString()).toBe(
      `${FREEZE_EFFECTIVE_DATE}T00:00:00.000Z`,
    );
    expect(FREEZE_EFFECTIVE_DATE_LABEL).toMatch(/^\d{1,2} [A-Z][a-z]+ \d{4}$/);
  });
});

describe("freezeApplies", () => {
  it("applies to a Free workspace whose plan ended on or after the date", () => {
    expect(freezeApplies({ ...base, movedToFreeAt: after })).toBe(true);
    expect(freezeApplies({ ...base, movedToFreeAt: FREEZE_EFFECTIVE_AT })).toBe(
      true,
    );
  });

  it("never applies to one that moved to Free before the date", () => {
    expect(freezeApplies({ ...base, movedToFreeAt: before })).toBe(false);
  });

  it("never applies to one that was never stamped", () => {
    expect(freezeApplies({ ...base, movedToFreeAt: null })).toBe(false);
  });

  it("never applies on a paid plan or without a cap", () => {
    expect(freezeApplies({ ...base, plan: "pro" })).toBe(false);
    expect(freezeApplies({ ...base, plan: "business" })).toBe(false);
    expect(freezeApplies({ ...base, limit: Number.POSITIVE_INFINITY })).toBe(
      false,
    );
  });

  it("takes another day for tests", () => {
    expect(
      freezeApplies({ ...base, movedToFreeAt: before, effectiveAt: before }),
    ).toBe(true);
  });
});

describe("splitKeptAndFrozen", () => {
  it("keeps every code when the rule doesn't apply, however many", () => {
    const codes = [code("a", 5), code("b", 0), code("c", 0)];
    for (const movedToFreeAt of [null, before]) {
      expect(splitKeptAndFrozen({ ...base, movedToFreeAt, codes })).toEqual({
        affected: false,
        kept: ["a", "b", "c"],
        frozen: [],
      });
    }
    expect(splitKeptAndFrozen({ ...base, plan: "pro", codes }).frozen).toEqual(
      [],
    );
  });

  it("keeps every code at or under the limit", () => {
    const codes = [code("a", 0), code("b", 0)];
    expect(splitKeptAndFrozen({ ...base, codes })).toEqual({
      affected: true,
      kept: ["a", "b"],
      frozen: [],
    });
    expect(
      splitKeptAndFrozen({ ...base, codes: [code("a", 0)] }).frozen,
    ).toEqual([]);
    expect(splitKeptAndFrozen({ ...base, codes: [] })).toEqual({
      affected: true,
      kept: [],
      frozen: [],
    });
  });

  it("over the limit, keeps the codes with the most scans", () => {
    const codes = [code("low", 1), code("high", 90), code("mid", 10)];
    expect(splitKeptAndFrozen({ ...base, codes })).toEqual({
      affected: true,
      kept: ["high", "mid"],
      frozen: ["low"],
    });
  });

  it("breaks a tie by the newest code, then by id", () => {
    const codes = [
      code("old", 3, { createdAt: new Date("2026-01-01T00:00:00Z") }),
      code("new", 3, { createdAt: new Date("2026-06-01T00:00:00Z") }),
      code("mid", 3, { createdAt: new Date("2026-03-01T00:00:00Z") }),
    ];
    expect(splitKeptAndFrozen({ ...base, codes }).kept).toEqual(["new", "mid"]);
    const twins = [code("b", 3), code("a", 3), code("c", 3)];
    expect(splitKeptAndFrozen({ ...base, codes: twins }).kept).toEqual([
      "c",
      "b",
    ]);
  });

  it("keeps the owner's choices first, whatever their scans", () => {
    const chosen = new Date("2026-12-20T00:00:00Z");
    const codes = [
      code("popular", 500),
      code("picked", 0, { keptOnFreeAt: chosen }),
      code("other", 20),
    ];
    expect(splitKeptAndFrozen({ ...base, codes })).toEqual({
      affected: true,
      kept: ["picked", "popular"],
      frozen: ["other"],
    });
  });

  it("fills the slots the owner left open with the most-scanned codes", () => {
    const chosen = new Date("2026-12-20T00:00:00Z");
    const codes = [
      code("picked", 0, { keptOnFreeAt: chosen }),
      code("a", 1),
      code("b", 2),
      code("c", 3),
    ];
    expect(splitKeptAndFrozen({ ...base, limit: 3, codes })).toEqual({
      affected: true,
      kept: ["picked", "c", "b"],
      frozen: ["a"],
    });
  });

  it("when more codes are chosen than fit, keeps the chosen with most scans", () => {
    const chosen = new Date("2026-12-20T00:00:00Z");
    const codes = [
      code("p1", 1, { keptOnFreeAt: chosen }),
      code("p2", 9, { keptOnFreeAt: chosen }),
      code("p3", 5, { keptOnFreeAt: chosen }),
      code("free", 100),
    ];
    expect(splitKeptAndFrozen({ ...base, codes })).toEqual({
      affected: true,
      kept: ["p2", "p3"],
      frozen: ["p1", "free"],
    });
  });

  it("keeps the frozen list in the input's order", () => {
    const codes = [code("z", 0), code("y", 0), code("x", 50), code("w", 0)];
    expect(splitKeptAndFrozen({ ...base, limit: 1, codes }).frozen).toEqual([
      "z",
      "y",
      "w",
    ]);
  });

  it("freezes everything with a limit of zero", () => {
    const codes = [code("a", 1), code("b", 2)];
    expect(splitKeptAndFrozen({ ...base, limit: 0, codes })).toEqual({
      affected: true,
      kept: [],
      frozen: ["a", "b"],
    });
  });
});
