/**
 * `text` with each half of a surrogate pair (an emoji cut in two) as U+FFFD,
 * as TextEncoder writes it. It's the text a code holds: the encoder draws
 * this, so what a scanner reads is compared with this too. A regular
 * expression, as the legacy and React Native builds can't count on
 * String.prototype.toWellFormed. Whole pairs match first and stay.
 */
export function wellFormed(text: string): string {
  return text.replace(
    /[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g,
    (match) => (match.length === 2 ? match : "\ufffd")
  );
}
