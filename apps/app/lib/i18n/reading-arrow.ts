/**
 * Arrow keys in reading order. Right to left (Arabic, Hebrew), rows of tabs,
 * tiles and slides run from right to left, so ArrowLeft means "next" there.
 * Swaps ArrowLeft and ArrowRight when `element` (the row, or the focused
 * item in it) lays out right to left; any other key comes back unchanged.
 *
 * Handlers for things that sit on the page left to right in every language
 * (positions on a QR code, a gradient's stops) keep the keys as they are.
 */
export function readingArrow(
  key: string,
  element: Element | null | undefined,
): string {
  if (key !== "ArrowLeft" && key !== "ArrowRight") return key;
  if (!element || getComputedStyle(element).direction !== "rtl") return key;
  return key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
}
