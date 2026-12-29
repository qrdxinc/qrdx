import { GITHUB_REPO_URL } from "@repo/config";
import type { IntegrationCatalogEntry } from "../types";

const REPO = GITHUB_REPO_URL;

/** The extension's Chrome Web Store listing (live since 2026-11). */
export const CHROME_WEB_STORE_URL =
  "https://chromewebstore.google.com/detail/bpepiomjdoicpmbihlohodghdglkhicc";
/** The same extension's Firefox Add-ons (AMO) listing (live since 16 Dec 2026). */
export const FIREFOX_ADD_ONS_URL =
  "https://addons.mozilla.org/en-US/firefox/addon/qrdx-qr-code-for-this-page/";
/** The plugin's Figma Community listing (live since Dec 2026). */
export const FIGMA_COMMUNITY_URL =
  "https://www.figma.com/community/plugin/1706676658479492903/qrdx-qr-code-generator";
/** The extension's Raycast Store listing (live since 30 Nov 2026). */
export const RAYCAST_STORE_URL =
  "https://www.raycast.com/ritesh_bucha/qrdx-raycast";
/** The add-on's Google Workspace Marketplace listing (live since 30 Nov 2026). */
export const GOOGLE_WORKSPACE_MARKETPLACE_URL =
  "https://workspace.google.com/marketplace/app/qrdx_%E2%80%93_qr_code_generator/645635853844";
const CLONE = `git clone ${REPO}.git\ncd qrdx && bun install`;

export const plugins: IntegrationCatalogEntry[] = [
  {
    slug: "chrome",
    name: "Chrome extension",
    tagline:
      "A styled QR code for the current tab, any link, image or selected text, one click away in Chrome or Firefox.",
    description: [
      "The extension shows a QR code for the page you're on. Edit the value, pick one of 12 style presets, set colors and size, then download a PNG or SVG, copy the image, or open it in QRdx.",
      "Right-click a link, an image or selected text to get its QR code. Everything runs in your browser; nothing is sent anywhere.",
      "Firefox (140 or later) installs it from Firefox Add-ons. Brave, Microsoft Edge and Opera run the same extension and offer to add it from its Chrome Web Store listing.",
    ],
    kind: "guide",
    surface: "plugins",
    canonicalPath: "/plugins#chrome",
    categories: ["plugins"],
    logo: { type: "image", src: "/integrations/chrome.svg" },
    plan: "no-account",
    builtBy: "QRdx",
    website: "https://www.google.com/chrome/",
    primaryAction: {
      type: "link",
      label: "Add to Chrome",
      href: CHROME_WEB_STORE_URL,
    },
    secondaryAction: {
      type: "link",
      label: "Add to Firefox",
      href: FIREFOX_ADD_ONS_URL,
    },
    steps: [
      {
        title: "Add it from your browser's store",
        body: "Open the QRdx listing in the Chrome Web Store and click Add to Chrome, or in Firefox Add-ons and click Add to Firefox. It's free and needs no account.",
      },
      {
        title: "Pin QRdx",
        body: "Pin it from the puzzle-piece menu (in Firefox, the Extensions button), then click its icon on any page.",
      },
    ],
    capabilities: [
      {
        title: "Current tab or anything you right-click",
        description: "Links, images and selected text from the context menu.",
      },
      {
        title: "12 style presets",
        description:
          "The playground's styles, with your own colors and 256–2048 px exports.",
      },
      {
        title: "PNG, SVG or clipboard",
        description:
          "Download either format, copy the image, or open it in QRdx.",
      },
      {
        title: "Private by design",
        description:
          "Only activeTab, contextMenus and storage permissions; runs entirely in the browser.",
      },
    ],
    keywords: [
      "browser",
      "extension",
      "tab",
      "context menu",
      "google",
      "firefox",
      "mozilla",
      "brave",
      "edge",
      "opera",
    ],
    related: ["figma", "raycast", "react"],
  },
  {
    slug: "figma",
    name: "Figma plugin",
    tagline:
      "Insert styled QR codes into Figma as editable vector layers, and update them in place.",
    description: [
      "Enter a URL or text, pick a style preset, colors and size, and the plugin inserts the QR code as vector layers at the center of your viewport. It stays sharp at any zoom.",
      "Select a code you inserted earlier to replace it while keeping its size, position and rotation, or reopen it with the Edit QR code button in Figma's right panel. The plugin has no network access.",
    ],
    kind: "guide",
    surface: "plugins",
    canonicalPath: "/plugins#figma",
    categories: ["plugins"],
    logo: { type: "image", src: "/integrations/figma.svg" },
    plan: "no-account",
    builtBy: "QRdx",
    website: "https://www.figma.com",
    primaryAction: {
      type: "link",
      label: "Open in Figma Community",
      href: FIGMA_COMMUNITY_URL,
    },
    steps: [
      {
        title: "Open it from Figma Community",
        body: "Open the QRdx listing in Figma Community and open the plugin in a design file. It's free and needs no QRdx account.",
      },
      {
        title: "Insert a code",
        body: "Enter a URL or text, pick a style and click Insert QR code.",
      },
    ],
    capabilities: [
      {
        title: "Vector layers",
        description: "Codes are editable vectors that stay sharp at any size.",
      },
      {
        title: "Replace in place",
        description:
          "Swap a selected code and keep its size, position, rotation and constraints.",
      },
      {
        title: "Edit later",
        description:
          "Each code remembers its content and style behind an Edit QR code button.",
      },
      {
        title: "Offline",
        description:
          "No network access. Its playground link carries only a web address.",
      },
    ],
    keywords: ["design", "vector", "plugin", "print", "mockup"],
    related: ["chrome", "raycast", "react"],
  },
  {
    slug: "raycast",
    name: "Raycast extension",
    tagline:
      "Generate, save and export customized QR codes from Raycast, or describe one to Raycast AI.",
    description: [
      "Generate QR codes with body patterns, corner styles, colors, frames and logos from the Raycast launcher, keep a library of saved codes, and export them.",
      "Generate QR with AI turns a plain-English description into settings, and Raycast AI can call the extension's tools directly.",
    ],
    kind: "guide",
    surface: "plugins",
    canonicalPath: "/plugins#raycast",
    categories: ["plugins"],
    logo: { type: "image", src: "/integrations/raycast.svg" },
    plan: "no-account",
    builtBy: "QRdx",
    website: "https://www.raycast.com",
    primaryAction: {
      type: "link",
      label: "Install from the Raycast Store",
      href: RAYCAST_STORE_URL,
    },
    steps: [
      {
        title: "Install it from the Raycast Store",
        body: "Open the QRdx listing in the Raycast Store and click Install Extension; Raycast opens and adds it. It's free, and styled codes need no QRdx account.",
      },
      {
        title: "Open it from Raycast",
        body: "Search for Generate QR, Saved QR Codes or Generate QR with AI.",
      },
    ],
    capabilities: [
      {
        title: "Generate QR",
        description: "Body patterns, corner styles, colors, frames and logos.",
      },
      {
        title: "Saved QR codes",
        description: "Browse, preview, edit and export saved configurations.",
      },
      {
        title: "Generate with AI",
        description:
          "Describe the code in plain English and Raycast AI sets it up.",
      },
    ],
    keywords: ["launcher", "mac", "productivity", "ai", "extension"],
    related: ["chrome", "figma", "claude-code"],
  },
  {
    slug: "canva",
    name: "Canva app",
    tagline:
      "Style a QR code in a Canva side panel and add it to your design in one click.",
    description: [
      "Enter a URL or text, then pick dot, eye and eye-dot patterns, colors from Canva's color picker, error correction and an optional logo. The preview updates as you go.",
      "Add to design places the code on your page as a 1024 px PNG with alt text.",
    ],
    kind: "guide",
    surface: "plugins",
    canonicalPath: "/plugins#canva",
    categories: ["plugins"],
    logo: { type: "image", src: "/integrations/canva-qr.svg" },
    plan: "no-account",
    builtBy: "QRdx",
    website: "https://www.canva.com",
    note: "Not in the Canva Apps Marketplace yet. Run it from source.",
    primaryAction: {
      type: "link",
      label: "View source",
      href: `${REPO}/tree/main/plugins/canva`,
    },
    steps: [
      {
        title: "Start the app",
        body: "This serves the app at http://localhost:8080.",
        snippet: {
          label: "Terminal",
          language: "bash",
          code: `${CLONE}\nbun run --filter @qrdx/canva-plugin start`,
        },
      },
      {
        title: "Create an app in the Canva Developer Portal",
        body: "At canva.com/developers/apps, create an app and set its Development URL to http://localhost:8080.",
      },
      {
        title: "Preview it",
        body: "Click Preview: the Canva editor opens with QRdx in the side panel.",
      },
    ],
    capabilities: [
      {
        title: "Live preview",
        description: "The code redraws as you change its content or style.",
      },
      {
        title: "Patterns",
        description: "Body, eye and eye-dot shapes, each shown as a thumbnail.",
      },
      {
        title: "Canva colors",
        description:
          "Foreground, background, eye and eye dot colors from Canva's color picker.",
      },
      {
        title: "Add to design",
        description: "A 1024 px PNG with alt text, placed on your page.",
      },
    ],
    keywords: ["design", "canva", "app", "print", "poster", "social"],
    related: ["figma", "chrome", "raycast"],
  },
  {
    slug: "google-workspace",
    name: "Google Workspace add-on",
    tagline:
      "Insert styled QR codes into Google Docs, Sheets and Slides from a side panel, or give every row of a list its own code.",
    description: [
      "Pick what the code opens (a link, text, a Wi-Fi network, an email, a phone call or a text message), a style and a size, preview it, then insert it: at the cursor in Docs, in the middle of the current slide in Slides, or in the current empty cell in Sheets. The image is saved in your file.",
      "In Sheets, select a column of links or text and the add-on writes an =IMAGE() formula next to each row, so each row shows its own code. The codes are drawn by QRdx's image API, so what you enter is sent to api.qrdx.dev; the add-on stores nothing and needs no account.",
    ],
    kind: "guide",
    surface: "plugins",
    canonicalPath: "/plugins#google-workspace",
    categories: ["plugins"],
    logo: { type: "image", src: "/integrations/google-sheets.svg" },
    plan: "no-account",
    builtBy: "QRdx",
    website: "https://workspace.google.com",
    primaryAction: {
      type: "link",
      label: "Install from the Marketplace",
      href: GOOGLE_WORKSPACE_MARKETPLACE_URL,
    },
    steps: [
      {
        title: "Install it from the Google Workspace Marketplace",
        body: "Open the QRdx listing in the Google Workspace Marketplace, click Install and allow the access it asks for. It's free and needs no QRdx account.",
      },
      {
        title: "Open it",
        body: "Open a Doc, a Sheet or a presentation: QRdx is in the side panel.",
      },
    ],
    capabilities: [
      {
        title: "Docs, Sheets and Slides",
        description:
          "At the cursor, on the current slide or in the current empty cell, saved in the file.",
      },
      {
        title: "Codes for a list",
        description:
          "An =IMAGE() formula next to each row of a column in Sheets.",
      },
      {
        title: "Wi-Fi, email, calls and texts",
        description:
          "Besides links and text, encoded as the QRdx editor encodes them.",
      },
      {
        title: "Styles and sizes",
        description:
          "Dark-on-light styles, each checked to scan, at 1, 1.5 or 2 inches.",
      },
    ],
    keywords: [
      "google",
      "docs",
      "sheets",
      "slides",
      "workspace",
      "spreadsheet",
      "add-on",
    ],
    related: ["google-sheets", "image-api", "chrome"],
  },
];
