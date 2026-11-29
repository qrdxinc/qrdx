import type {
  QrCodeListItem,
  QrCodeView,
} from "@/app/(app)/dashboard/codes/_lib/qr-codes";

// What a code's row and its actions menu show for its state, in one place,
// so the cards, the rows and the code's own page agree (and so it's tested
// without rendering a menu): which rows need a status badge, and what a
// frozen code (lib/freeze) may still offer.

export type RowCode = QrCodeView & Partial<QrCodeListItem>;

/** Paused, from a list row (pausedAt) or the code page's view (paused). */
export const isPausedCode = (code: RowCode): boolean =>
  code.pausedAt != null || code.paused === true;

/**
 * Whether a list row shows its status badge: anything but a plain active
 * code, so a frozen, paused or ended code is never mistaken for one.
 */
export function needsStatusBadge(code: RowCode): boolean {
  return (
    code.status !== "active" ||
    isPausedCode(code) ||
    code.frozen === true ||
    (code.ended ?? null) !== null
  );
}

export interface CodeMenuState {
  /** Frozen over a Free limit: the server refuses every change to it */
  frozen: boolean;
  /** May edit the link, the design and the settings */
  editable: boolean;
  /** May pause and resume (on every plan, frozen or not) */
  pausable: boolean;
  paused: boolean;
}

/** What a code's actions may offer to someone who may (or may not) write. */
export function codeMenuState(code: RowCode, canWrite: boolean): CodeMenuState {
  const frozen = code.status === "active" && code.frozen === true;
  return {
    frozen,
    editable: canWrite && !frozen,
    pausable: canWrite && !code.deletedAt,
    paused: isPausedCode(code),
  };
}
