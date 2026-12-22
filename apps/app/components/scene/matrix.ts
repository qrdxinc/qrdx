import { getQRSymbol } from "qrdx/core";

/** Modules of quiet zone around the code (the standard asks for 4). */
export const QUIET_ZONE = 4;

/** The plain static code for a link, as the scene draws it. */
export interface SceneMatrix {
  /** Modules across the symbol, without the quiet zone */
  size: number;
  /** Row by row, `true` for a dark module */
  dark: boolean[][];
}

/**
 * The engine's matrix for the link exactly as typed: no short link, no
 * redirect, nothing stored. Level H (30 % of the code can be covered) leaves room for the scene's
 * details; the encoder raises it on its own when the data still fits.
 */
export function getSceneMatrix(link: string): SceneMatrix {
  const symbol = getQRSymbol({ value: link, level: "H" });
  return { size: symbol.size, dark: symbol.modules };
}
