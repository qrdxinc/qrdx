// What the plugins add to their catalog entries (packages/integrations/src/
// catalog/entries/plugins.ts): what kind of plugin it is, where it runs, where
// to install it and what it looks like. The editor's More menu reads it; the
// site keeps its own copy for /plugins. A plugin with a `storeUrl` installs
// from its store; the others install from source until they're listed. A
// plugin with no real screenshots yet has none: never a mockup.

import { GITHUB_REPO_URL } from "@repo/config";
import {
  CHROME_WEB_STORE_URL,
  FIGMA_COMMUNITY_URL,
  GOOGLE_WORKSPACE_MARKETPLACE_URL,
  RAYCAST_STORE_URL,
} from "@repo/integrations/src/catalog/entries/plugins";

const REPO = GITHUB_REPO_URL;

export type PluginSlug =
  | "chrome"
  | "figma"
  | "raycast"
  | "canva"
  | "google-workspace";

/**
 * A real screenshot of the plugin, in public/images/plugins (WebP, at most
 * 1600 px wide). To swap one, replace the file and update its size here.
 */
export interface PluginShot {
  src: string;
  width: number;
  height: number;
  /** What the screenshot shows. */
  alt: string;
  /** The line under it; also its thumbnail's name. */
  caption: string;
  /** A whole window with its own rounded corners: drawn without a border. */
  window?: boolean;
}

export interface PluginInfo {
  slug: PluginSlug;
  /** Eyebrow, e.g. "Browser extension". */
  kind: string;
  /** Where it runs, as short chips. */
  platforms: string[];
  /** The store it will be listed in. */
  store: string;
  /** Store listing; set once it's published, and it becomes the main button. */
  storeUrl?: string;
  /** Install-from-source instructions: the README section, else the folder. */
  installUrl: string;
  sourceUrl: string;
  /** Its screenshots, the first shown first; none until there are real ones. */
  shots: PluginShot[];
}

const SHOTS = "/images/plugins";

export const PLUGINS: PluginInfo[] = [
  {
    slug: "chrome",
    kind: "Browser extension",
    // Brave, Edge and Opera run the same build, and the Chrome Web Store
    // listing offers it to them (checked 12 Dec 2026). Firefox has its own
    // listing (live 16 Dec 2026).
    platforms: [
      "Chrome 120+",
      "Firefox 140+",
      "Brave",
      "Edge",
      "Opera",
      "Windows",
      "macOS",
      "Linux",
      "ChromeOS",
    ],
    store: "Chrome Web Store",
    storeUrl: CHROME_WEB_STORE_URL,
    installUrl: `${REPO}/tree/main/plugins/chrome#build-and-load-unpacked`,
    sourceUrl: `${REPO}/tree/main/plugins/chrome`,
    shots: [
      {
        src: `${SHOTS}/chrome-popup.webp`,
        width: 1280,
        height: 800,
        alt: "The QRdx Chrome extension's popup: a code for the current page, the style presets, the colors and the export size.",
        caption: "The popup draws a code for the page you're on.",
      },
      {
        src: `${SHOTS}/chrome-right-click.webp`,
        width: 1280,
        height: 800,
        alt: "Selected text on a web page, its right-click menu with “QR code for selected text”, and the popup showing that text's code.",
        caption: "Right-click a link, an image or selected text.",
      },
    ],
  },
  {
    slug: "figma",
    kind: "Figma plugin",
    platforms: ["Figma Design", "Desktop app for macOS and Windows"],
    store: "Figma Community",
    storeUrl: FIGMA_COMMUNITY_URL,
    installUrl: `${REPO}/tree/main/plugins/figma#import-for-development`,
    sourceUrl: `${REPO}/tree/main/plugins/figma`,
    shots: [
      {
        src: `${SHOTS}/figma-replace.webp`,
        width: 1600,
        height: 1193,
        alt: "A QR code on the Figma canvas as vector layers, selected, with the QRdx plugin open to replace it or insert a new one.",
        caption: "Codes land as vector layers. Select one to replace it.",
      },
      {
        src: `${SHOTS}/figma-styles.webp`,
        width: 1373,
        height: 1368,
        alt: "The QRdx Figma plugin: the URL field, a live preview and the style presets above Insert QR code.",
        caption: "Type a URL or text, pick a style and insert it.",
      },
    ],
  },
  {
    slug: "raycast",
    kind: "Raycast extension",
    platforms: ["Raycast for macOS", "Raycast AI"],
    store: "Raycast Store",
    storeUrl: RAYCAST_STORE_URL,
    installUrl: `${REPO}/tree/main/plugins/raycast`,
    sourceUrl: `${REPO}/tree/main/plugins/raycast`,
    shots: [
      {
        src: `${SHOTS}/raycast-body-patterns.webp`,
        width: 1500,
        height: 950,
        alt: "The QRdx Raycast extension's body-pattern picker with previews of each pattern.",
        caption: "Pick a body pattern from a preview of each.",
        window: true,
      },
      {
        src: `${SHOTS}/raycast-corner-eyes.webp`,
        width: 1500,
        height: 950,
        alt: "The Raycast extension's corner-eye picker, with Square, Rounded and Gear previews.",
        caption: "Corner eyes are picked the same way.",
        window: true,
      },
      {
        src: `${SHOTS}/raycast-ai.webp`,
        width: 1500,
        height: 950,
        alt: "Generate QR with AI in Raycast, with example descriptions to start from.",
        caption: "Or describe the code and Raycast AI sets it up.",
        window: true,
      },
    ],
  },
  {
    slug: "canva",
    kind: "Canva app",
    platforms: ["Canva editor", "Web and desktop app"],
    store: "Canva Apps Marketplace",
    installUrl: `${REPO}/tree/main/plugins/canva`,
    sourceUrl: `${REPO}/tree/main/plugins/canva`,
    shots: [
      {
        src: `${SHOTS}/canva-editor.webp`,
        width: 1600,
        height: 854,
        alt: "The QRdx app in Canva's side panel, with the URL, a preview and pattern thumbnails, next to a design with the code on its page.",
        caption: "Style the code in the side panel and add it to your page.",
      },
    ],
  },
  {
    slug: "google-workspace",
    kind: "Add-on for Docs, Sheets and Slides",
    platforms: ["Google Docs", "Google Sheets", "Google Slides", "On the web"],
    store: "Google Workspace Marketplace",
    storeUrl: GOOGLE_WORKSPACE_MARKETPLACE_URL,
    installUrl: `${REPO}/tree/main/plugins/google-workspace`,
    sourceUrl: `${REPO}/tree/main/plugins/google-workspace`,
    // Real screenshots come from a test deployment (plugins/google-workspace/
    // PUBLISHING.md, step 6).
    shots: [],
  },
];

export const REQUEST_PLUGIN_URL = `${REPO}/issues/new`;
