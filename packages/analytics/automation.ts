/**
 * Browsers driven by a script, kept out of the numbers: when this says so,
 * Umami, PostHog and Featurebase never load and track() sends nothing.
 *
 * Why (7 Dec 2026): from 3 Dec Umami counted 500 to 900 sessions a day from
 * Singapore, China and Hong Kong. Every one was "laptop Chrome" on Windows 10
 * or macOS with a near-square screen no laptop has (1280x1200, 1600x1600,
 * 1234x1147, 1205x1057), in Chinese, opening /id/playground and
 * /zh-hans/playground and sending editor_opened and playground_handoff. A few
 * US sessions reported exactly 800x600, headless Chrome's default window.
 * They drowned the playground funnel.
 *
 * A browser counts as automated when any of these hold:
 * - it says so: `navigator.webdriver` is true (WebDriver, Playwright,
 *   Puppeteer and headless Chrome set it);
 * - its user agent names a headless browser, an audit tool or a crawler
 *   (HeadlessChrome, Lighthouse, PhantomJS, "bot", "crawl", "spider"; not
 *   Cubot, a phone brand);
 * - its screen is exactly 800x600;
 * - no touch, a screen at least 1000 px wide, and height / width between
 *   0.85 and 1.15: a near-square desktop screen, which real laptops and
 *   monitors almost never are. Portrait monitors (above 1.15) and 4:3 or
 *   5:4 desktops (0.75, 0.8) still count, and so does every touch screen.
 *   The cost: the rare real near-square monitor (16:18 panels, about 1.13)
 *   isn't counted either.
 */

/** What the rules read, from navigator and window.screen. */
export interface AutomationEnv {
  webdriver?: boolean;
  userAgent?: string;
  maxTouchPoints?: number;
  screenWidth?: number;
  screenHeight?: number;
}

const AUTOMATION_AGENT =
  /HeadlessChrome|Lighthouse|PhantomJS|(?<!cu)bot\b|crawl|spider/i;

const NEAR_SQUARE_MIN = 0.85;
const NEAR_SQUARE_MAX = 1.15;
const NEAR_SQUARE_MIN_WIDTH = 1000;

/** Whether a browser with these traits is likely a script. Pure. */
export function isLikelyAutomation(env: AutomationEnv): boolean {
  if (env.webdriver === true) return true;
  if (env.userAgent && AUTOMATION_AGENT.test(env.userAgent)) return true;
  const { screenWidth: width, screenHeight: height } = env;
  if (!(width && height && width > 0 && height > 0)) return false;
  if (width === 800 && height === 600) return true;
  const ratio = height / width;
  return (
    env.maxTouchPoints === 0 &&
    width >= NEAR_SQUARE_MIN_WIDTH &&
    ratio >= NEAR_SQUARE_MIN &&
    ratio <= NEAR_SQUARE_MAX
  );
}

/** This browser's traits; empty outside one. */
export function automationEnv(): AutomationEnv {
  if (typeof navigator === "undefined") return {};
  const screen =
    typeof window === "undefined"
      ? undefined
      : (window as Window & { screen?: Screen }).screen;
  return {
    webdriver: navigator.webdriver,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    screenWidth: screen?.width,
    screenHeight: screen?.height,
  };
}

/** isLikelyAutomation for this browser; false if it can't be read. Never throws. */
export function isAutomatedBrowser(): boolean {
  try {
    return isLikelyAutomation(automationEnv());
  } catch {
    return false;
  }
}
