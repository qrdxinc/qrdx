import { damagedCodewords, getCodewordMap, LOGO_EC_SAFETY } from "qrdx/core";

/**
 * A scene's one landmark in the middle of its code (the lighthouse, the
 * windmill), cleared the way the engine clears the space under a logo
 * (packages/qrdx/src/logo-budget.ts): the scenes' codes are level H, every
 * codeword with a module in the cleared square counts as one error in its
 * Reed–Solomon block, and no block may lose more than `LOGO_EC_SAFETY` of
 * what it can repair (the Logo QR badge's budget). The square is centred,
 * an odd number of modules across, as near `CENTRE_SHARE` of the code and
 * its quiet zone as the budget allows: 7 of the 16-character link's 29
 * modules (worst block 6 of a budget of 6), 13 of the 105-character
 * link's 57 (4 of 8).
 *
 * Inside the square the piece stands on its own ground and needn't be the
 * code from above; outside it the code is as everywhere, and the piece's
 * plan stays in the square (tests/scene/island.test.ts, rule 5).
 */

/** The cleared square's share of the code and its quiet zone, across. */
export const CENTRE_SHARE = 0.19;

/** The cleared square: its top-left module and how many modules across. */
export interface CentreArea {
  c: number;
  r: number;
  size: number;
}

/** The square as the island kit hands it to the piece. */
export interface CentreSlot extends CentreArea {
  /** The ground's height across it (flat) */
  g: number;
  /** Its left and back edges (x, z) */
  x0: number;
  z0: number;
}

/** Codewords the centred square `across` wide spoils in each block of a level-H code `size` modules across. */
export function centreDamage(size: number, across: number): number[] {
  const map = getCodewordMap((size - 17) / 4, "H");
  const start = (size - across) / 2;
  const modules: number[] = [];
  for (let r = start; r < start + across; r++) {
    for (let c = start; c < start + across; c++) modules.push(r * size + c);
  }
  return damagedCodewords(map, modules);
}

/**
 * The centred square to clear in a level-H code `size` modules across with
 * a quiet zone of `quiet`: as near `share` of the whole across as fits the
 * budget, or null when not even 3 modules do.
 */
export function centreArea(
  size: number,
  quiet: number,
  share = CENTRE_SHARE,
): CentreArea | null {
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || version < 1 || version > 40) return null;
  const budget = Math.floor(
    getCodewordMap(version, "H").correctable * LOGO_EC_SAFETY,
  );
  const wanted = share * (size + 2 * quiet);
  for (
    let across = 2 * Math.round((wanted - 1) / 2) + 1;
    across >= 3;
    across -= 2
  ) {
    if (Math.max(...centreDamage(size, across)) <= budget) {
      const start = (size - across) / 2;
      return { c: start, r: start, size: across };
    }
  }
  return null;
}

/** Whether a module lies in the cleared square. */
export function inCentre(
  area: CentreArea | null | undefined,
  r: number,
  c: number,
) {
  return (
    !!area &&
    r >= area.r &&
    c >= area.c &&
    r < area.r + area.size &&
    c < area.c + area.size
  );
}
