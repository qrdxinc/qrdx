// The link-preview fetchers of chat and social apps: what they send as their
// user agent when someone pastes a link. Pure. Every one of them is also a
// bot to `isbot`, so their fetches are never recorded as scans
// (lib/scans.ts recordScan; tests/lib/link-preview.test.ts checks it).
// Search engines (Googlebot and the rest) are not here: they keep getting
// the redirect, as every visitor did before link previews.

const LINK_PREVIEW_BOTS: readonly RegExp[] = [
  // Slack's unfurler
  /\bSlackbot\b|\bSlack-ImgProxy\b/,
  /\bWhatsApp\//,
  // X
  /\bTwitterbot\b/,
  // Facebook and Messenger; Apple Messages sends "facebookexternalhit/1.1
  // Facebot Twitterbot/1.0" when it builds a link preview.
  /\bfacebookexternalhit\b|\bFacebot\b/,
  /\bLinkedInBot\b/,
  /\bTelegramBot\b/,
  /\bDiscordbot\b/,
  /\bApplebot\b/,
  /\bPinterest(?:bot)?\//,
];

/** Whether a request's user agent is a chat or social app building a link preview. */
export function isLinkPreviewBot(
  userAgent: string | null | undefined,
): boolean {
  if (!userAgent) return false;
  return LINK_PREVIEW_BOTS.some((pattern) => pattern.test(userAgent));
}
