// The "Made with QRdx" footer on hosted pages moved from a Pro feature to a
// Business one (owner decision, 30 Nov 2026: "new Pro only"). Free and new
// Pro subscriptions show it; Business (and custom deals on Business) don't.
// Pro subscriptions created before PRO_FOOTER_CUTOFF keep footer-free pages
// for as long as that subscription lasts: they paid while the pricing page
// promised them (lib/plans.ts getHostedPageFooter applies it).
//
// Its own module, with no imports, so tests can read it without the plans.

/**
 * The moment the copy stopped promising footer-free pages on Pro. A Pro
 * subscription Polar created before it (subscription.created_at, which never
 * changes once stored) keeps its pages without the footer; one created from
 * it on shows the footer.
 *
 * Set it in the release pull request to the moment the new copy is live
 * everywhere it's read: the core release to main and the marketing site's
 * deploy (qrdxinc/cloud apps/site serves /pricing and the compare pages),
 * whichever comes later. Later is the safe side: it only keeps the footer
 * off for a few more new subscribers. Earlier would put the footer on pages
 * of people who subscribed while the old promise was still on the site.
 */
export const PRO_FOOTER_CUTOFF = new Date("2026-12-07T00:00:00.000Z");
