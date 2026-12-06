/** biome-ignore-all lint/suspicious/noBitwiseOperators: reads the format bits */
// getQRSymbol: the symbol a design draws, with the version, level and mask
// the encoder picked. The SDK conformance corpus (sdks/conformance) takes its
// expected matrices from here, so it must be the symbol createQRCodeTree
// encodes: the logo held to its budget, then autoLevel and exactLevel. The
// level and mask are read back from the format bits drawn in the matrix
// (ISO/IEC 18004 §7.9), which the encoder wrote on its own.
import { describe, expect, it } from "vitest";
import { getQRSymbol } from "../src/helpers";
import { capImageSettings } from "../src/logo-budget";
import { encodeSymbol } from "../src/symbol";
import { resolveErrorLevel } from "../src/utils";
import type { ErrorLevel, QRProps } from "../types";

/** 16 bytes: version 2 at M, which the encoder raises to Q by default. */
const BOOSTED = "https://qrdx.dev";

/** A small square block standing in for a logo. */
const LOGO =
  "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2210%22%20height%3D%2210%22%3E%3Crect%20width%3D%2210%22%20height%3D%2210%22%2F%3E%3C%2Fsvg%3E";

/** Level and mask from the first copy of the format bits. */
function formatOf(modules: boolean[][]): { level: ErrorLevel; mask: number } {
  const at = (x: number, y: number) => (modules[y]?.[x] ? 1 : 0);
  const cells: [number, number][] = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ];
  let bits = 0;
  cells.forEach(([x, y], i) => {
    bits |= at(x, y) << i;
  });
  const data = (bits ^ 0x54_12) >>> 10;
  const levels: Record<number, ErrorLevel> = { 0: "M", 1: "L", 2: "H", 3: "Q" };
  return { level: levels[data >>> 3] ?? "M", mask: data & 7 };
}

describe("getQRSymbol", () => {
  it("reports the version, level and mask drawn in the matrix", () => {
    for (const value of ["1", "hello", BOOSTED, "x".repeat(400)]) {
      for (const level of ["L", "M", "Q", "H"] as const) {
        for (const exactLevel of [false, true]) {
          const symbol = getQRSymbol({ value, level, exactLevel });
          expect(symbol.size).toBe(symbol.version * 4 + 17);
          expect(symbol.modules).toHaveLength(symbol.size);
          expect(
            symbol.modules.every((row) => row.length === symbol.size)
          ).toBe(true);
          expect(formatOf(symbol.modules)).toEqual({
            level: symbol.level,
            mask: symbol.mask,
          });
        }
      }
    }
  });

  it("returns the level the encoder raised, unless exactLevel", () => {
    expect(getQRSymbol({ value: BOOSTED, level: "M" })).toMatchObject({
      version: 2,
      level: "Q",
    });
    expect(
      getQRSymbol({ value: BOOSTED, level: "M", exactLevel: true })
    ).toMatchObject({ version: 2, level: "M" });
  });

  it("encodes at the level drawn: autoLevel with a large logo is H", () => {
    const props: QRProps = {
      value: BOOSTED,
      level: "M",
      size: 256,
      autoLevel: true,
      imageSettings: { src: LOGO, width: 80, height: 80, excavate: true },
    };
    const capped = capImageSettings(
      { ...props, margin: 0, autoLevel: true },
      props.imageSettings
    );
    const drawn = resolveErrorLevel({ ...props, imageSettings: capped });
    expect(drawn).toBe("H");
    const symbol = getQRSymbol(props);
    expect(symbol.level).toBe("H");
    expect(symbol.modules).toEqual(
      encodeSymbol(BOOSTED, drawn, false).getModules()
    );
  });

  it("returns a copy of the modules", () => {
    const first = getQRSymbol({ value: "copy" });
    first.modules[0]![0] = !first.modules[0]![0];
    expect(getQRSymbol({ value: "copy" }).modules[0]![0]).not.toBe(
      first.modules[0]![0]
    );
  });
});
