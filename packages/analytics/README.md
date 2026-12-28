# @repo/analytics

QRdx's browser-side analytics and cookie consent: the cookie banner and preferences (c15t, local mode), the tools they gate, and `track()`. Client code only. The app's server parts stay in `apps/app/lib/analytics` (`server.ts` for server events, `acquisition.ts`, `usage.ts`, the sign-up recorder), as does the server action that reads a user's plan (`apps/app/actions/analytics.ts`).

| Module | What it holds |
| --- | --- |
| `index.ts` (`@repo/analytics`) | `track`, `trackPageview`, `resetAnalytics` and the event types |
| `events.ts` | The event catalogue: every event and its properties |
| `track.ts` | Sends an event to Umami and (with consent) PostHog, after `privacy.ts` strips it; `trackOncePerPageview` sends one at most once per page view (an offer that re-renders counts once) |
| `automation.ts` | `isLikelyAutomation`: whether the browser is driven by a script, so none of the tools load (see below) |
| `privacy.ts` | PII guards for properties, URLs and titles; `registerUntrackedPaths` and `isUntrackedAnalyticsPath`; Do Not Track and Global Privacy Control |
| `google-tag.ts` | Google's tag: Google Analytics 4 page views after the "Analytics" choice, Google Ads conversions (`trackAdsConversion`: sign-up, checkout, trial, purchase) after "Marketing". Nothing loads before a choice; ad personalisation is always denied, and Ads stays off under Do Not Track or Global Privacy Control |
| `posthog.ts` | PostHog, loaded only after the "Analytics" choice, through the same-origin `/ingest` proxy (`@repo/next-config` rewrites it) |
| `umami.ts` | Umami: cookieless, no consent needed, off under Do Not Track or Global Privacy Control |
| `identity.ts` | Keeps PostHog in step with the Better Auth session (user id, and coarse properties such as the email's domain, never the full address: the legal pages name each one, `apps/app/tests/lib/posthog-disclosure.test.ts`), and sends `sign_up` / `sign_in` with the dialog they came from |
| `auth-prompt.ts` | Why the sign-in dialog or a sign-up line appeared (`AUTH_PROMPT_REASONS`), `auth_prompt_shown` / `auth_prompt_dismissed`, and the tab's last dialog for the sign-up that follows |
| `analytics.tsx` | `<Analytics>`: the Umami script, pageviews on App Router navigations, identity |
| `featurebase.tsx`, `featurebase-launcher.ts` | The Featurebase widget (after the "Functionality" choice) and the hook that moves its launcher aside |
| `config.ts` | Where analytics may run (the app's own host; local development only with the debug switch; never in an automated browser), and the consent mirror cookie |
| `keys.ts` | The public ids it reads: `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID`, `NEXT_PUBLIC_UMAMI_SCRIPT_URL`, `NEXT_PUBLIC_FEATUREBASE_APP_ID`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GOOGLE_ADS_ID` and the four `NEXT_PUBLIC_GOOGLE_ADS_*_LABEL`s (the app's `env.ts` extends it) |
| `consent/*` | `<ConsentManager>` (banner, preferences, the tools above), `<CookieSettingsButton>`, the early banner script, the banner inset the editor's popovers keep clear of |

## Automated browsers

Browsers driven by a script don't count. When `isLikelyAutomation` (`automation.ts`) says a browser is one, Umami's script and PostHog never load, Featurebase stays off, and `track()` and `trackPageview()` return without sending anything. The cookie banner and consent work as usual, and every caller of `track()` keeps working: it just records nothing.

Why: from 3 Dec 2026 Umami counted 500 to 900 sessions a day from Singapore, China and Hong Kong. Every one was "laptop Chrome" on Windows 10 or macOS with a near-square screen no laptop has (1280x1200, 1600x1600, 1234x1147, 1205x1057), in Chinese, opening `/id/playground` and `/zh-hans/playground` and sending `editor_opened` and `playground_handoff`. A few US sessions reported exactly 800x600, headless Chrome's default window.

A browser counts as automated when any of these hold:

- `navigator.webdriver` is true (WebDriver, Playwright, Puppeteer and headless Chrome set it);
- its user agent contains HeadlessChrome, Lighthouse, PhantomJS, or "bot", "crawl" or "spider" (not Cubot, a phone brand);
- its screen is exactly 800x600;
- it has no touch (`maxTouchPoints` is 0), its screen is at least 1000 px wide, and height / width is between 0.85 and 1.15.

The last rule leaves portrait monitors (height / width above 1.15), 4:3 and 5:4 desktops (0.75, 0.8) and every touch screen counted. Its cost is the rare real near-square monitor (16:18 panels, about 1.13), which isn't counted either. The rules are plain functions with tests in `apps/app/tests/lib/analytics-automation.test.ts`.

## What an app passes in

- **Its untracked pages.** Which pages record nothing (the main app's customer pages, the scanner, template demos) depends on the app's routes, so the app registers them once, before anything can be tracked: `registerUntrackedPaths(isUntrackedPath)`. Until it does, every page counts as untracked and nothing is sent, so a missing registration loses numbers rather than recording a customer's page. The main app registers in `apps/app/lib/analytics/privacy.ts`, which re-exports this package's `privacy` module: its consent manager wrapper (mounted on every page that tracks) and its own analytics modules import it first, and so does any of its code that checks a path.
- **A link component** for the privacy policy links: `<ConsentManager link={…}>`. The main app passes `LocaleLink`, which keeps the visitor's language.
- **Optionally, `getPlan`**: a function (the main app's server action) that returns the signed-in user's plan for PostHog's person properties. It's only called after the visitor allowed analytics. Without it, the plan is left out.
- **Copy**: the components read the `consent` messages through next-intl, so the app's `NextIntlClientProvider` must include that namespace.

```tsx
<ConsentManager link={LocaleLink} getPlan={getAnalyticsPlan} />
```

The main app wraps this in `apps/app/components/consent/consent-manager.tsx` and imports everything else from this package directly. The tests live in the app (`apps/app/tests/lib/analytics.test.ts`, `apps/app/tests/lib/analytics-automation.test.ts`, `apps/app/tests/lib/consent-manager.test.tsx`).
