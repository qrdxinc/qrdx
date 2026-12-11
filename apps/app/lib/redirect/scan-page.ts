import { LOCALE_INFO, type Locale } from "@repo/i18n/config";

// The look of every screen QRdx itself shows someone who scanned a code:
// the /q status pages (app/q/[slug]/status-page.ts), the ended and password
// pages (./pages.ts), "Share your location?" (lib/scan-location/
// step-page.ts) and a hosted page's notices (app/(app)/p/_components/
// scan-notice.tsx). The public pages' clean look, light only like them: the
// frame's hairline sides running the full height, full-width hairlines
// between rows with a small square where they cross a side, square corners,
// one blue, Funnel Display and Funnel Sans, mono uppercase only on buttons.
// The HTML pages are self-contained (no scripts of ours, no stylesheet), so
// the look is one inline stylesheet scoped to .qs, and the faces are QRdx's
// own copies in public/fonts (the scanner's browser never asks a font
// service), loaded from the main host so custom domains get them too
// (next.config.ts lets any origin read /fonts).

/**
 * The clean kit's light tokens (packages/design-system/styles/clean.css,
 * .qx-clean): these pages can't load that file, so they carry the values
 * themselves. tests/lib/scan-page.test.ts keeps the two in step.
 */
export const SCAN_PAGE_TOKENS = {
  bg: "#fff",
  bg2: "#fafafa",
  ink: "#0b0b0c",
  ink2: "#3a3a40",
  mute: "#62626a",
  line: "#e2e2e4",
  line2: "#d4d4d8",
  node: "#c4c4ca",
  blue: "#155dfc",
  "blue-h": "#0f4fe0",
  bad: "#cc272e",
} as const;

const LATIN =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const LATIN_EXT =
  "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF";

/** public/fonts: name, file stem, weight. Other scripts fall back to the system's face. */
const FACES = [
  ["Funnel Display", "funnel-display-v3", "500"],
  ["Funnel Sans", "funnel-sans-v3", "400 600"],
  ["Fragment Mono", "fragment-mono-v6", "400"],
] as const;

/** The faces' @font-face rules, from `origin` (the main host). */
export function scanPageFonts(origin: string): string {
  return FACES.flatMap(([family, file, weight]) =>
    [
      ["latin", LATIN],
      ["latin-ext", LATIN_EXT],
    ].map(
      ([subset, range]) =>
        `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url(${origin}/fonts/${file}-${subset}.woff2) format("woff2");unicode-range:${range}}`,
    ),
  ).join("\n");
}

const tokens = Object.entries(SCAN_PAGE_TOKENS)
  .map(([name, value]) => `--${name}:${value}`)
  .join(";");

/**
 * The rules, scoped to .qs (the HTML pages' <body>, the hosted page notice's
 * root). The faces come from next/font's variables where the page has them
 * (the hosted page notice), else from scanPageFonts. Buttons in scripts the
 * mono face doesn't draw take the sans face without tracking: spacing out
 * Arabic or Devanagari letters breaks how they join.
 */
export const SCAN_PAGE_CSS = `.qs{${tokens};--disp:var(--font-funnel-display,"Funnel Display"),var(--font-funnel-sans,"Funnel Sans"),ui-sans-serif,system-ui,sans-serif;--sans:var(--font-funnel-sans,"Funnel Sans"),ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--mono:var(--font-fragment-mono,"Fragment Mono"),ui-monospace,SFMono-Regular,Menlo,monospace;--ease-out:cubic-bezier(0.23,1,0.32,1);color-scheme:light;margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);font-family:var(--sans);font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent}
.qs *,.qs *::before,.qs *::after{box-sizing:border-box}
.qs-row+.qs-row{border-top:1px solid var(--line)}
.qs-in{position:relative;width:min(1312px,100% - 20px);margin-inline:auto;border-inline:1px solid var(--line);padding-inline:20px}
.qs-row+.qs-row>.qs-in::before,.qs-row+.qs-row>.qs-in::after{content:"";position:absolute;top:-4px;width:7px;height:7px;background:var(--bg);border:1px solid var(--node)}
.qs-in::before{left:-4px}
.qs-in::after{right:-4px}
.qs-top>.qs-in{display:flex;align-items:center;min-height:56px}
.qs-brand{display:inline-flex;align-items:center;gap:8px;color:var(--ink);font-family:var(--disp);font-size:19px;font-weight:500;letter-spacing:-0.02em;text-decoration:none}
.qs-brand img,.qs-brand svg{display:block;flex:none;width:24px;height:24px;color:var(--blue)}
.qs-main{flex:1;display:flex}
.qs-main>.qs-in{display:flex;flex-direction:column;justify-content:center;padding-block:48px 64px}
.qs-box{width:100%;max-width:520px}
.qs h1{margin:0 0 12px;font-family:var(--disp);font-size:30px;font-weight:500;line-height:1.15;letter-spacing:-0.02em;text-wrap:balance;overflow-wrap:anywhere}
.qs-box>p{margin:0;max-width:65ch;color:var(--ink2);font-size:17px;line-height:26px;text-wrap:pretty}
.qs-box>p.qs-aside{margin-top:16px;color:var(--mute);font-size:14px;line-height:22px}
.qs-acts{display:flex;flex-direction:column;gap:8px;margin-top:28px}
.qs-b{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:11px 18px;border:1px solid var(--blue);border-radius:0;background:var(--blue);color:#fff;font-family:var(--mono);font-size:12px;font-weight:400;line-height:1.35;letter-spacing:0.07em;text-transform:uppercase;text-align:center;text-decoration:none;cursor:pointer;transition:background-color 150ms ease,border-color 150ms ease,transform 160ms var(--ease-out)}
.qs-b:active{transform:scale(0.97)}
.qs:is(:lang(ar),:lang(he),:lang(hi),:lang(th),:lang(ja),:lang(ko),:lang(zh)) .qs-b{font-family:var(--sans);font-size:14px;font-weight:600;letter-spacing:0}
.qs-b.sec{border-color:var(--line2);background:var(--bg);color:var(--ink)}
.qs-b:disabled{opacity:0.6;cursor:default;transform:none}
.qs-b:focus-visible,.qs a:focus-visible,.qs input:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
@media (hover:hover) and (pointer:fine){.qs-b:hover{background:var(--blue-h);border-color:var(--blue-h)}.qs-b.sec:hover{background:var(--bg2);border-color:var(--ink)}.qs-foot a:hover{color:var(--ink)}}
.qs-form{display:flex;flex-direction:column;gap:8px;margin-top:28px}
.qs-form label{font-size:14px;font-weight:600;line-height:20px}
.qs-form input{width:100%;height:48px;margin:0;padding:0 14px;border:1px solid var(--line2);border-radius:0;background:var(--bg);color:var(--ink);font:inherit;font-size:16px;transition:border-color 150ms ease}
.qs-form input:focus-visible{outline-offset:-1px;border-color:var(--blue)}
.qs-form input[aria-invalid="true"]{border-color:var(--bad)}
.qs-form .qs-b{margin-top:8px}
.qs-error{display:flex;align-items:baseline;gap:8px;margin:0;color:var(--bad);font-size:14px;line-height:20px}
.qs-error::before{content:"";flex:none;width:7px;height:7px;background:currentColor;transform:translateY(-1px)}
.qs-status{margin:16px 0 0;font-size:14px;color:var(--ink2)}
.qs-status:empty{display:none}
.qs-next{margin:16px 0 0;color:var(--mute);font-size:14px;line-height:22px;overflow-wrap:anywhere}
.qs-next strong{color:var(--ink);font-weight:600}
.qs-foot>.qs-in{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;min-height:52px;padding-block:12px}
.qs-foot a{color:var(--mute);font-size:13px;line-height:20px;text-decoration:underline;text-decoration-color:var(--line2);text-underline-offset:3px;transition:color 150ms ease}
@media (min-width:640px){.qs-in{width:min(1312px,100% - 128px);padding-inline:32px}.qs-top>.qs-in{min-height:64px}.qs-main>.qs-in{padding-block:72px 96px}.qs h1{font-size:40px;line-height:44px;letter-spacing:-0.8px}.qs-acts{flex-direction:row;flex-wrap:wrap}}
@media (prefers-reduced-motion:reduce){.qs-b{transition:background-color 150ms ease,border-color 150ms ease}.qs-b:active{transform:none}}`;

/** `<html lang dir>` for the scanner's language (Arabic and Hebrew read right to left). */
export function htmlLangAttributes(locale: Locale): string {
  const { dir } = LOCALE_INFO[locale];
  return dir === "rtl" ? `lang="${locale}" dir="rtl"` : `lang="${locale}"`;
}

/**
 * A whole page in this look. `title`, `head` and `body` are trusted HTML
 * (escape what they hold); `body` is the page's rows (.qs-row), and
 * `fontsOrigin` is where public/fonts is served (the main host).
 */
export function scanDocument({
  locale,
  title,
  head = "",
  body,
  fontsOrigin,
}: {
  locale: Locale;
  title: string;
  head?: string;
  body: string;
  fontsOrigin: string;
}): string {
  return `<!doctype html>
<html ${htmlLangAttributes(locale)}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
${head ? `${head}\n` : ""}<title>${title}</title>
<style>
${scanPageFonts(fontsOrigin)}
${SCAN_PAGE_CSS}
</style>
</head>
<body class="qs">
${body}
</body>
</html>`;
}
