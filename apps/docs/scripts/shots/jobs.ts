// Every picture and clip in the docs, as a job the runner (run.ts) can
// replay after a UI change. Steps reach the state through the app's own UI,
// by role, label and visible text. The data they see is the seed
// (seed.mjs): Harbor Lane Coffee, a café that doesn't exist, in a Business
// workspace, so every feature of qrdx.dev is on screen.
//
// Ids are what pages write in <Shot id="…" />. Keep them stable: renaming
// one breaks every page that uses it (the build says which).
import { CANONICAL_ORIGIN } from "@repo/config";
import { toSVGString } from "qrdx/core";
import { requestSignInCode } from "./browser";
import type { Driver, Job } from "./types";

/** The open dialog, whatever its title. */
const DIALOG = {
  find: "css",
  name: '[role="dialog"], [role="alertdialog"]',
} as const;
const MENU = { find: "css", name: '[role="menu"], [role="listbox"]' } as const;
/** A phone, for pages a visitor sees after scanning. */
const PHONE = { width: 390, height: 844, mobile: true } as const;
const TALL = { width: 1440, height: 1100 } as const;

// example.com: reserved for examples, and a domain ending the editor doesn't warn about.
const SAMPLE_URL = "https://example.com/menu";

/** The code page's own tabs are links inside <main> (the sidebar has a "Settings" link too). */
const codeTab = (name: string) => (page: Driver) =>
  page.click("link", name, { within: "main", exact: true });

async function waitDialog(page: Driver) {
  await page.waitFor(
    `() => !!document.querySelector('[role="dialog"], [role="alertdialog"]')`,
  );
  await page.pause(400);
}

/** Scrolls the panel so a Design group's row is at its top, with the controls under it in view. */
async function groupToTop(page: Driver, name: string) {
  await page.evaluate(
    `(name) => { const n = window.__e2e.norm(name); const row = window.__e2e.all("button").find((b) => b.hasAttribute("aria-expanded") && window.__e2e.name(b).startsWith(n)); if (!row) throw new Error("No group " + name); row.scrollIntoView({ block: "start", behavior: "instant" }); return true; }`,
    name,
  );
  await page.pause(300);
}

/** The playground's Design step (the step tabs are Content, Design and Download). */
const designStep = (page: Driver) =>
  page.click("tab", "design", { exact: true });

/** The playground with a real link typed in, so the preview is a real code. */
async function playgroundWithLink(page: Driver) {
  await page.waitFor(
    `() => !!(window.__e2e && window.__e2e.byRole("tab", "content"))`,
    60_000,
  );
  await page.fill("Website address", SAMPLE_URL);
  await page.pause(800);
  await page.waitQuiet();
}

/** Opens a group of the Design step's Fine-tune list (its row is a button named after it) unless it is open already. */
async function openDesignSection(page: Driver, inside: string, name: string) {
  const open = await page.evaluate<boolean>(
    `(text) => document.body.innerText.includes(text)`,
    inside,
  );
  if (!open) {
    await page.evaluate(
      `(name) => { const row = [...document.querySelectorAll("button")].find((b) => window.__e2e.visible(b) && b.innerText.trim().split("\\n")[0].trim() === name); if (!row) throw new Error("No section " + name); row.setAttribute("data-shots-section", "1"); row.scrollIntoView({ block: "center", behavior: "instant" }); return true; }`,
      name,
    );
    await page.pointerClick("css", "[data-shots-section]");
  }
  await page.waitText(inside);
  await page.pause(500);
}

/**
 * A code that encodes a page's own address: here that's the capture server,
 * which no reader can open. Drawn again by the engine for the same path on
 * qrdx.dev, in the app's stored default design (storedStyleDefaults in
 * apps/app/config/qr.ts), in place of the code next to `caption`.
 */
async function codeOnQrdx(page: Driver, caption: string, path: string) {
  const svg = toSVGString({
    value: `${CANONICAL_ORIGIN}${path.replaceAll("{ws}", page.ws)}`,
    size: 160,
    bgColor: "#ffffff",
    fgColor: "#000000",
    eyeColor: "#000000",
    dotColor: "#000000",
    bodyPattern: "circle",
    cornerEyePattern: "gear",
    cornerEyeDotPattern: "circle",
    level: "Q",
  });
  await page.evaluate(
    `(caption, markup) => {
      const label = window.__e2e.byText(caption);
      const old = label && (label.closest("figure") ?? label.parentElement).querySelector("svg");
      if (!old) throw new Error("No code next to " + caption);
      const next = new DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
      for (const name of ["class", "style", "role", "aria-label"]) if (old.hasAttribute(name)) next.setAttribute(name, old.getAttribute(name));
      next.removeAttribute("width");
      next.removeAttribute("height");
      old.replaceWith(next);
      return true;
    }`,
    caption,
    svg,
  );
  await page.pause(200);
}

export const JOBS: Job[] = [
  // ─── Getting started ────────────────────────────────────────────────────
  {
    kind: "shot",
    id: "dashboard-home",
    look: "window",
    title: "The workspace home after signing in",
    alt: "The QRdx dashboard home for a workspace called Harbor Lane Coffee: counts of dynamic codes, scans and landing pages, and a list of recent codes.",
    pages: [
      "/docs/getting-started",
      "/docs/help/getting-started/first-qr-code",
    ],
    route: "{ws}",
  },
  {
    kind: "shot",
    id: "playground-content",
    look: "window",
    title: "The playground with a link typed in",
    alt: "The QRdx playground's Content step: the type of code with URL picked among Wi-Fi, Contact and other types, the website address filled in, the Static or Dynamic choice under it, and the live QR code preview on the right.",
    pages: [
      "/docs/help/getting-started/first-qr-code",
      "/docs/getting-started",
      "/docs/dynamic-qr-codes",
    ],
    route: "/playground",
    steps: playgroundWithLink,
  },
  {
    kind: "shot",
    id: "playground-type-picker",
    look: "focus",
    title: "Choosing a QR code type",
    alt: "The Choose a QR code type dialog of the playground: a search field at the top, categories such as Links & files, Contact & connect and Payments on the left, and popular types such as URL, Wi-Fi, Contact, WhatsApp and Email.",
    pages: [
      "/docs/help/getting-started/first-qr-code",
      "/docs/help/getting-started/static-vs-dynamic",
    ],
    route: "/playground",
    viewport: TALL,
    steps: async (page) => {
      await playgroundWithLink(page);
      // "More types", after the type tiles, opens the picker.
      await page.click("button", "More types", { exact: true });
      await waitDialog(page);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "playground-design",
    look: "window",
    title: "The Design step of the playground",
    alt: "The Design step of the playground: a grid of styles to pick a look from, Describe a look for an AI design, and the Fine-tune groups (Dots and eyes, Colors, Logo, Frame and label), with the styled QR code preview on the right.",
    pages: [
      "/docs/help/designing/colors-and-contrast",
      "/docs/features/patterns",
      "/docs/features/colors-gradients",
    ],
    route: "/playground",
    // Tall enough for the Fine-tune groups under the styles.
    viewport: TALL,
    steps: async (page) => {
      await playgroundWithLink(page);
      await designStep(page);
      await page.pause(600);
    },
  },
  {
    kind: "shot",
    id: "design-colors",
    look: "window",
    title: "The Colors group of the Design step",
    alt: "The Design step of the playground with the Colors group open: background, foreground, eye and dot colors with their hex values, a row of ready-made palettes under them, and the code in those colors on the right.",
    pages: ["/docs/help/designing/colors-and-contrast"],
    route: "/playground",
    steps: async (page) => {
      await playgroundWithLink(page);
      await designStep(page);
      await page.pause(400);
      await openDesignSection(page, "Contrast Checker", "Colors");
    },
  },
  {
    kind: "shot",
    id: "design-logo",
    look: "window",
    title: "A logo in the center of the code",
    alt: "The Logo group of the playground's Design step after a quick icon is picked: Logo in the center switched on, the Wi-Fi icon picked among the quick icons, brand logos and Upload your logo, the logo options under them, and the icon in the middle of the code on the right with the modules behind it cleared.",
    pages: ["/docs/help/designing/logos"],
    route: "/playground",
    viewport: TALL,
    steps: async (page) => {
      await playgroundWithLink(page);
      await designStep(page);
      await page.pause(400);
      await openDesignSection(page, "Logo in the center", "Logo");
      // A quick icon as the logo, then the switch if picking one left it off.
      await page.click("button", "Wi-Fi icon", { exact: true });
      await page.pause(800);
      await page.evaluate(
        `() => { const toggle = window.__e2e.byLabel("Logo in the center"); if (toggle && toggle.getAttribute("aria-checked") !== "true") window.__e2e.click(toggle); return true; }`,
      );
      // The Logo group at the top of the panel, its controls in view.
      await groupToTop(page, "Logo");
      await page.pause(1200);
      await page.waitQuiet(15_000);
    },
  },
  {
    kind: "shot",
    id: "design-frame",
    look: "window",
    title: "Picking a frame and its label",
    alt: "The Frame and label group of the playground's Design step: the frame in use, Banner, a search field with Upload SVG beside it, the groups of frames and the frames as tiles, then the label, Scan for menu, with ready-made labels and the frame and text colors; the framed code on the right.",
    pages: ["/docs/help/designing/frames"],
    route: "/playground",
    viewport: TALL,
    steps: async (page) => {
      await playgroundWithLink(page);
      await designStep(page);
      await page.pause(400);
      await openDesignSection(page, "Upload SVG", "Frame and label");
      await page.click("button", "Banner", { exact: true });
      await page.pause(500);
      await page.click("button", "Scan for menu", { exact: true });
      await page.pause(800);
      // The group from its row: the frame picked, the search and the groups of frames.
      await groupToTop(page, "Frame and label");
      await page.waitQuiet(15_000);
    },
  },
  {
    kind: "shot",
    id: "playground-art",
    look: "window",
    title: "AI art in the playground",
    alt: "The Picture in the code group of the playground's Design step with AI art picked: the Code, Scene and Photo modes and a gallery of styles that write the prompt, where a prompt turns the code into AI artwork while it stays scannable.",
    pages: ["/docs/help/designing/art", "/docs/features/art-qr"],
    route: "/playground",
    viewport: TALL,
    steps: async (page) => {
      await playgroundWithLink(page);
      await designStep(page);
      await page.pause(400);
      await openDesignSection(page, "Image QR", "Picture in the code");
      await page.click("button", "AI art", { exact: true });
      await page.pause(800);
      await groupToTop(page, "Picture in the code");
    },
  },
  {
    kind: "shot",
    id: "playground-styles",
    look: "focus",
    title: "Browsing every style",
    alt: "The style browser of the playground: a grid of ready-made QR code styles with their names, grouped by category.",
    pages: ["/docs/help/designing/save-a-design"],
    route: "/playground",
    viewport: TALL,
    steps: async (page) => {
      await playgroundWithLink(page);
      // The styles open the Design step; Browse all is beside them.
      await designStep(page);
      await page.pause(400);
      await page.click("button", "Browse all");
      await waitDialog(page);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "playground-download",
    look: "focus",
    title: "Downloading a code",
    alt: "The Download QR code dialog of the playground: a choice of image file formats such as PNG, SVG and PDF, the size, and the download button.",
    pages: [
      "/docs/help/getting-started/download-and-print",
      "/docs/features/downloads",
    ],
    route: "/playground",
    steps: async (page) => {
      await playgroundWithLink(page);
      // The editor's main action, named after the chosen format.
      await page.click("button", "Download PNG", { exact: true });
      await waitDialog(page);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "playground-fine-tune",
    look: "window",
    title: "Fine-tuning the dots and eyes",
    alt: "The Fine-tune list of the playground's Design step with Dots and eyes open: the dot shape, the finish and the eye style, next to the live preview.",
    pages: [
      "/docs/help/designing/logos",
      "/docs/features/logos",
      "/docs/help/designing/colors-and-contrast",
    ],
    route: "/playground",
    steps: async (page) => {
      await playgroundWithLink(page);
      await designStep(page);
      await page.pause(400);
      await openDesignSection(page, "Dot shape", "Dots and eyes");
      await groupToTop(page, "Dots and eyes");
    },
  },
  {
    kind: "shot",
    id: "playground-contrast",
    look: "focus",
    title: "The contrast checker",
    alt: "The contrast checker of the playground: the code's foreground and background colors, their contrast ratio, and whether scanners read it well.",
    pages: [
      "/docs/help/designing/colors-and-contrast",
      "/docs/help/designing/scan-score",
    ],
    route: "/playground",
    steps: async (page) => {
      await playgroundWithLink(page);
      // The checker opens from the Colors group of the Design step.
      await designStep(page);
      await page.pause(400);
      await openDesignSection(page, "Contrast Checker", "Colors");
      await page.click("button", "Contrast Checker", { exact: true });
      await waitDialog(page);
    },
    focus: DIALOG,
  },

  // ─── Dynamic codes ──────────────────────────────────────────────────────
  {
    kind: "shot",
    id: "codes-list",
    look: "window",
    title: "The list of dynamic codes",
    alt: "The Codes page listing dynamic QR codes with their short links, destinations, tags, scan counts and a seven-day sparkline.",
    pages: ["/docs/help/dynamic-codes/create", "/docs/dynamic-qr-codes"],
    route: "{ws}/codes",
  },
  {
    kind: "shot",
    id: "new-code-dialog",
    look: "focus",
    title: "Creating a dynamic code",
    alt: "The New dynamic QR code dialog: the destination URL field, the short link domain, an optional custom back-half and title, folder and tags, and the design preview.",
    pages: ["/docs/help/dynamic-codes/create", "/docs/getting-started"],
    route: "{ws}/codes",
    viewport: TALL,
    steps: async (page) => {
      await page.click("button", "New code", { exact: true });
      await waitDialog(page);
      await page.fill(
        "Destination URL",
        "https://harborlane.example/winter-menu",
      );
      await page.pause(600);
      await page.waitQuiet();
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "code-overview",
    look: "window",
    title: "A dynamic code's page",
    alt: "The page of a dynamic code named Loyalty card: its short link, the address it opens, scan totals, the QR image with download buttons, and the list of options.",
    pages: [
      "/docs/help/dynamic-codes/change-the-link",
      "/docs/help/dynamic-codes/scans",
    ],
    route: "{ws}/codes/shots_code_loyalty",
  },
  {
    kind: "shot",
    id: "edit-link-dialog",
    look: "focus",
    title: "Changing where a code points",
    alt: "The Edit dynamic QR code dialog, with the Destination URL field at the top, the short link domain and back-half below it, and the code's design on the right.",
    pages: ["/docs/help/dynamic-codes/change-the-link"],
    route: "{ws}/codes/shots_code_loyalty",
    viewport: TALL,
    steps: async (page) => {
      await page.click("button", "Edit link", { exact: true });
      await waitDialog(page);
      await page.waitQuiet(15_000);
      await page.waitText("Scan score", 30_000);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "code-settings",
    look: "window",
    title: "A code's Settings tab",
    alt: "The Settings tab of a dynamic code with every control in use: a password set, a start and an end date, a scan limit of 300 and a fallback address for scans outside the window.",
    pages: [
      "/docs/help/dynamic-codes/pause-schedule-limit",
      "/docs/help/dynamic-codes/password",
      "/docs/code-controls",
    ],
    route: "{ws}/codes/shots_code_latte",
    steps: async (page) => {
      await codeTab("Settings")(page);
      await page.waitText("Scan limit");
      await page.pause(400);
    },
  },
  {
    kind: "shot",
    id: "code-password",
    look: "window",
    title: "Protecting a code with a password",
    alt: "The Access & schedule panel of a code's Settings tab with a password typed into the Password field (shown masked), a start and an end date, a scan limit and a fallback address, and the Save changes button under them.",
    pages: ["/docs/help/dynamic-codes/password", "/docs/code-controls"],
    route: "{ws}/codes/shots_code_latte",
    steps: async (page) => {
      await codeTab("Settings")(page);
      await page.waitText("Scan limit");
      await page.fill("Password", "harbor-2026");
      await page.pause(300);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Access & schedule",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "code-analytics",
    look: "window",
    title: "One code's analytics",
    alt: "The Analytics tab of a dynamic code: scans over time, and breakdowns by country, city, device, operating system and browser.",
    pages: ["/docs/help/dynamic-codes/scans", "/docs/tracking-and-conversions"],
    route: "{ws}/codes/shots_code_loyalty",
    steps: async (page) => {
      await codeTab("Analytics")(page);
      await page.waitText("Scans over time", 30_000);
      await page.pause(800);
    },
  },
  {
    kind: "shot",
    id: "analytics-workspace",
    look: "window",
    title: "Workspace analytics",
    alt: "The Analytics page: totals for the last 30 days and a line chart of scans per day across every code in the workspace.",
    pages: ["/docs/help/dynamic-codes/scans", "/docs/tracking-and-conversions"],
    route: "{ws}/analytics",
  },
  {
    kind: "shot",
    id: "routing-rules",
    look: "window",
    title: "Routing rules on a code",
    alt: "The Smart routing panel of a code's Settings tab: rules by operating system, language and time of day, each with its destination, an A/B split at the end, and the Test your rules panel under them.",
    pages: ["/docs/help/dynamic-codes/routing", "/docs/smart-routing"],
    route: "{ws}/codes/shots_code_loyalty",
    steps: async (page) => {
      await codeTab("Settings")(page);
      await page.waitText("Add rule");
      await page.pause(300);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Smart routing",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "routing-test",
    look: "window",
    title: "Testing routing rules",
    alt: "The routing test panel: a pretend scan with a chosen device, operating system, country and language, the Run test button, and the rule that would match.",
    pages: ["/docs/help/dynamic-codes/routing", "/docs/smart-routing"],
    route: "{ws}/codes/shots_code_loyalty",
    viewport: TALL,
    steps: async (page) => {
      await codeTab("Settings")(page);
      await page.waitText("Test your rules");
      // A collapsible header whose text continues in a smaller span: click
      // the innermost element whose text starts with it.
      await page.evaluate(
        `() => { const norm = window.__e2e.norm; let best = null; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT); while (walker.nextNode()) { const el = walker.currentNode; if (window.__e2e.visible(el) && norm(el.textContent).startsWith("test your rules")) best = el; } if (!best) throw new Error("no Test your rules"); window.__e2e.click(best); return true; }`,
      );
      await page.waitText("Run test");
      await page.scrollTo("button", "Run test");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 420`),
      );
      await page.click("button", "Run test", { exact: true });
      await page.pause(1200);
      await page.waitQuiet();
    },
  },
  {
    kind: "shot",
    id: "folders-menu",
    look: "focus",
    title: "Folders",
    alt: "The folder menu of the Codes page, open: All codes, then the workspace's folders Menus, Events and Marketing with a Print runs subfolder, and the option to make a new folder.",
    pages: [
      "/docs/help/dynamic-codes/archive-and-delete",
      "/docs/dynamic-qr-codes",
    ],
    route: "{ws}/codes",
    steps: async (page) => {
      await page.click("button", "All codes, change folder");
      await page.waitFor(
        `() => !!document.querySelector('[role="menu"], [role="listbox"], [role="dialog"]')`,
      );
      await page.pause(400);
    },
    focus: MENU,
  },
  {
    kind: "shot",
    id: "code-actions-menu",
    look: "focus",
    title: "A code's actions menu",
    alt: "The actions menu of a code in the list, open: edit, duplicate, move to a folder, archive and move to trash among them.",
    pages: ["/docs/help/dynamic-codes/archive-and-delete"],
    route: "{ws}/codes",
    viewport: { width: 1440, height: 1500 },
    steps: async (page) => {
      // The row's "…" button has no name of its own: mark the last button in
      // the row that names the code, then open it with a real pointer click
      // (a Radix menu ignores synthetic clicks).
      await page.evaluate(
        `() => { const title = window.__e2e.byText("Window poster"); const row = title.closest("li, [role=row], article") ?? title.parentElement.parentElement.parentElement; const buttons = [...row.querySelectorAll("button")].filter((b) => window.__e2e.visible(b)); buttons[buttons.length - 1].setAttribute("data-shots-target", "1"); return buttons.length; }`,
      );
      await page.pointerClick("css", "[data-shots-target]");
      await page.waitFor(`() => !!document.querySelector('[role="menu"]')`);
      await page.pause(400);
    },
    focus: MENU,
  },
  {
    kind: "shot",
    id: "change-type-dialog",
    look: "focus",
    title: "Changing what a code opens",
    alt: "The Change what this code opens dialog of a dynamic code: the address it opens now, and the hosted pages the same printed code can open instead, such as a link list, a menu, a coupon or a form.",
    pages: ["/docs/help/dynamic-codes/change-the-type"],
    route: "{ws}/codes/shots_code_loyalty",
    viewport: { width: 1440, height: 1500 },
    steps: async (page) => {
      await page.click("button", "Change type", { exact: true });
      await waitDialog(page);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "import-csv",
    look: "window",
    title: "Importing codes from a CSV file",
    alt: "The Import codes from CSV page: step one asks for a CSV file and links a sample file; the columns the file may have are listed below.",
    pages: ["/docs/help/dynamic-codes/import", "/docs/migrate"],
    route: "{ws}/codes/import",
  },
  {
    kind: "shot",
    id: "nfc-page",
    look: "window",
    title: "Writing a code's link to an NFC tag",
    alt: "The Use with NFC page of a code: the link to write to a tag, a copy button, and how taps are counted apart from scans.",
    pages: ["/docs/nfc"],
    route: "{ws}/codes/shots_code_loyalty/nfc",
    steps: (page) =>
      codeOnQrdx(
        page,
        "Open this page on an Android phone",
        "{ws}/codes/shots_code_loyalty/nfc",
      ),
  },

  // ─── Pages and forms ────────────────────────────────────────────────────
  {
    kind: "shot",
    id: "pages-list",
    look: "window",
    title: "The list of hosted pages",
    alt: "The Pages & forms list: a menu page and a feedback form page, each with its short link, template, last update and scan count; the feedback page has a Responses button.",
    pages: [
      "/docs/help/pages-and-forms/create-a-page",
      "/docs/landing-pages",
      "/docs/forms-and-pages",
    ],
    route: "{ws}/pages",
  },
  {
    kind: "shot",
    id: "page-templates",
    look: "focus",
    title: "Starting a page from a template",
    alt: "The page template picker: cards for menu, event, business card, coupon, feedback and other page types.",
    pages: ["/docs/help/pages-and-forms/create-a-page", "/docs/landing-pages"],
    route: "{ws}/pages",
    viewport: TALL,
    steps: async (page) => {
      await page.click("button", "New page", { exact: true });
      await page.pause(1500);
      await page.waitQuiet();
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "page-editor",
    look: "window",
    title: "The page editor",
    alt: "The page editor for a feedback page: the Blocks tab on the left with the header and form blocks, and a phone-sized live preview of the page on the right.",
    pages: [
      "/docs/help/pages-and-forms/create-a-page",
      "/docs/help/pages-and-forms/forms",
      "/docs/landing-pages",
    ],
    route: "{ws}/pages/shots_page_feedback",
    viewport: TALL,
  },
  {
    kind: "shot",
    id: "form-responses",
    look: "window",
    title: "Form responses",
    alt: "The Responses page of a feedback form: the answers, newest first, each with a star rating, the choices picked and a free-text note, and the Export CSV and Export to Google Sheets buttons.",
    pages: ["/docs/help/pages-and-forms/forms", "/docs/forms-and-pages"],
    route: "{ws}/pages/shots_page_feedback/responses",
  },
  {
    kind: "shot",
    id: "hosted-menu-page",
    look: "window",
    title: "A hosted menu page on a phone",
    alt: "A hosted menu page as a visitor sees it on a phone: the café's name and the start of its menu, Coffee and Bakery sections with prices, a Favourite badge and what each item contains.",
    pages: ["/docs/help/pages-and-forms/create-a-page", "/docs/landing-pages"],
    route: "/p/k2Pm9Qa",
    viewport: PHONE,
  },
  {
    kind: "shot",
    id: "hosted-form-page",
    look: "window",
    title: "A hosted form on a phone",
    alt: "A hosted feedback form on a phone: a star rating, a multiple-choice question, a text field and an optional email field for a reply.",
    pages: ["/docs/help/pages-and-forms/forms", "/docs/forms-and-pages"],
    route: "/p/Fz2Hb9m",
    viewport: PHONE,
  },

  // ─── Designs, themes, files ─────────────────────────────────────────────
  {
    kind: "shot",
    id: "themes-list",
    look: "window",
    title: "Saved themes",
    alt: "The Themes page of a workspace: a shared theme named Harbor Lane brand with its preview, marked as the default for new codes.",
    pages: ["/docs/help/designing/save-a-design"],
    route: "{ws}/themes",
  },
  {
    kind: "shot",
    id: "files-page",
    look: "window",
    title: "The Files page",
    alt: "The Files page of a workspace, where PDFs, images and other files for codes and pages are uploaded, with its Choose files button.",
    pages: ["/docs/files"],
    route: "{ws}/files",
  },

  // ─── Teams and workspace settings ───────────────────────────────────────
  {
    kind: "shot",
    id: "team-members",
    look: "window",
    title: "The Team page",
    alt: "The Team page of a workspace: four members with their roles (owner, admin, member, viewer), whether two-step verification is on, and when they joined; below it, the Require two-step verification switch.",
    pages: [
      "/docs/help/teams/create-and-invite",
      "/docs/help/teams/roles",
      "/docs/teams",
    ],
    route: "{ws}/settings/team",
  },
  {
    kind: "shot",
    id: "team-invite",
    look: "window",
    title: "Inviting someone",
    alt: "The Invite people section of the Team page: an email address typed in, the role to give them, the Create invite link button, and a pending invitation below.",
    pages: ["/docs/help/teams/create-and-invite", "/docs/help/teams/seats"],
    route: "{ws}/settings/team",
    viewport: TALL,
    steps: async (page) => {
      await page.waitText("Invite people");
      await page.fill("Email", "sam@harborlane.example");
      await page.pause(300);
    },
    // The Pending invitations section follows it (one invitation in the seed).
    capture: {
      kind: "element",
      find: "section",
      name: "Invite people",
      margin: 16,
      below: 176,
    },
  },
  {
    kind: "shot",
    id: "require-two-step",
    look: "window",
    title: "Requiring two-step verification",
    alt: "The Two-step verification card of the Team page, with the Require two-step verification switch and the note that the owner's own account needs it first.",
    pages: ["/docs/help/teams/require-two-step-verification"],
    route: "{ws}/settings/team",
    steps: async (page) => {
      await page.scrollTo("text", "Require two-step verification");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 200`),
      );
      await page.pause(300);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Two-step verification",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "workspace-general",
    look: "window",
    title: "Workspace settings",
    alt: "The General settings of a workspace: its logo, name and URL, with Save and the Delete workspace option at the bottom.",
    pages: ["/docs/teams", "/docs/help/teams/create-and-invite"],
    route: "{ws}/settings",
  },
  {
    kind: "shot",
    id: "plan-usage",
    look: "window",
    title: "Plan and usage",
    alt: "The Plan & usage page: the workspace's plan, what it includes, the Manage billing link, and this month's usage against the plan's limits.",
    pages: [
      "/docs/help/account-and-billing/plans",
      "/docs/help/account-and-billing/change-plan",
      "/docs/plans-and-limits",
      "/docs/usage",
    ],
    route: "{ws}/settings/usage",
    viewport: TALL,
  },
  {
    kind: "shot",
    id: "custom-domains",
    look: "window",
    title: "Custom domains",
    alt: "The Custom domains page: a verified domain, qr.harborlane.example, with its DNS records available to show, a Check DNS button and the Add domain button.",
    pages: ["/docs/help/domains/custom-domains", "/docs/custom-domains"],
    route: "{ws}/settings/domains",
  },
  {
    kind: "shot",
    id: "add-domain-dialog",
    look: "window",
    title: "Adding a domain",
    alt: "The Custom domains page with the Add domain form open: a field for the hostname and the button that adds it.",
    pages: ["/docs/help/domains/custom-domains", "/docs/custom-domains"],
    route: "{ws}/settings/domains",
    steps: async (page) => {
      await page.click("button", "Add domain", { exact: true });
      await page.pause(900);
      await page.waitQuiet();
    },
  },
  {
    kind: "shot",
    id: "dns-records",
    look: "window",
    title: "The DNS records of a domain",
    alt: "The DNS records of a custom domain: a CNAME record pointing the hostname at QRdx and a TXT record proving ownership, each with a copy button.",
    pages: ["/docs/help/domains/custom-domains", "/docs/custom-domains"],
    route: "{ws}/settings/domains",
    steps: async (page) => {
      await page.click("button", "Show DNS records");
      await page.pause(800);
    },
    capture: {
      kind: "element",
      find: "card",
      name: "qr.harborlane.example",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "webhooks-list",
    look: "window",
    title: "Webhooks",
    alt: "The Webhooks page of a workspace: one endpoint with the events it receives, its enabled switch, a Send test button and the Add endpoint button.",
    pages: ["/docs/webhooks", "/docs/developers/quickstart"],
    route: "{ws}/settings/webhooks",
  },
  {
    kind: "shot",
    id: "add-endpoint-dialog",
    look: "focus",
    title: "Adding a webhook endpoint",
    alt: "The Add webhook endpoint dialog with an Endpoint URL typed in and the five events ticked: scans, scan milestones, new codes, code changes and form submissions.",
    pages: ["/docs/webhooks"],
    route: "{ws}/settings/webhooks",
    steps: async (page) => {
      await page.click("button", "Add endpoint", { exact: true });
      await waitDialog(page);
      await page.fill(
        "Endpoint URL",
        "https://hooks.harborlane.example/orders",
      );
      await page.pause(300);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "webhook-deliveries",
    look: "window",
    title: "An endpoint's deliveries",
    alt: "The deliveries page of a webhook endpoint: its signing secret (hidden, with Reveal and Rotate), and recent deliveries with their event, status, attempts and a Retry now button on a failed one.",
    pages: ["/docs/webhooks"],
    route: "{ws}/settings/webhooks/shots_hook_crm",
  },
  {
    kind: "shot",
    id: "api-keys",
    look: "window",
    title: "API keys",
    alt: "The API keys & apps page: two keys with their names, masked prefixes, scopes and last use, a Create key button, and under them the OAuth apps section with one app and New app.",
    pages: [
      "/docs/developers/api-keys",
      "/docs/developers/quickstart",
      "/docs/developers/rest-api",
    ],
    route: "{ws}/settings/developers",
  },
  {
    kind: "shot",
    id: "create-key-dialog",
    look: "focus",
    title: "Creating an API key",
    alt: "The Create key dialog: a name for the key, the access to give it (full, read only or custom scopes) and an optional expiry.",
    pages: ["/docs/developers/api-keys", "/docs/developers/quickstart"],
    route: "{ws}/settings/developers",
    steps: async (page) => {
      await page.click("button", "Create key", { exact: true });
      await waitDialog(page);
      await page.fill("Name", "Order sync");
      await page.pause(300);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "client-portal",
    look: "window",
    title: "The client portal settings",
    alt: "The Client portal page: the portal's address with copy and open buttons, Branding with the name clients see, a logo and an accent color, and under Clients the form that invites a client by email to the folders they can see, with the Invite client button.",
    pages: ["/docs/client-portal", "/docs/client-reports"],
    route: "{ws}/settings/clients",
    // Tall enough for the Clients form and its Invite client button.
    viewport: { width: 1440, height: 1500 },
    // The page exists only with a valid QRDX_EE_LICENSE; without one it is a
    // 404, which must fail the job rather than become the picture.
    steps: async (page) => {
      await page.waitText("Invite client");
    },
  },
  {
    kind: "shot",
    id: "audit-log",
    look: "window",
    title: "The audit log",
    alt: "The Audit log page of a Business workspace: filters by person, category and date above the list of recorded changes, each with the time, who made it and what they changed.",
    pages: ["/docs/help/teams/audit-log"],
    route: "{ws}/settings/audit-log",
    steps: async (page) => {
      await page.waitText("Changed the destination");
      // The last 30 days in the date filters, so they show dates.
      const day = (ago: number) =>
        new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
      await page.fill("To (UTC)", day(0));
      await page.pause(1200);
      await page.waitText("Changed the destination");
      await page.fill("From (UTC)", day(30));
      await page.pause(1200);
      await page.waitText("Changed the destination");
      await page.pause(600);
    },
  },
  {
    kind: "shot",
    id: "single-sign-on",
    look: "window",
    title: "Single sign-on settings",
    alt: "The Single sign-on page: tabs for OIDC and SAML 2.0, the fields for the identity provider's details, and the Save connection button.",
    pages: ["/docs/help/teams/single-sign-on"],
    route: "{ws}/settings/sso",
    viewport: TALL,
    // Like the client portal: only with a valid QRDX_EE_LICENSE.
    steps: async (page) => {
      await page.waitText("Save connection");
    },
  },

  // ─── Account ────────────────────────────────────────────────────────────
  {
    kind: "shot",
    id: "account-security",
    look: "window",
    title: "Profile and security",
    alt: "The security part of the Profile & security page: two-step verification with its Turn on button, passkeys with one named Work laptop, and the devices signed in to the account.",
    pages: [
      "/docs/help/privacy-and-security/account-security",
      "/docs/help/privacy-and-security/two-step-verification",
      "/docs/help/privacy-and-security/passkeys",
    ],
    route: "/settings/account",
    viewport: TALL,
    steps: async (page) => {
      // The section's heading in the page, not its link in "On this page".
      await page.evaluate(
        `() => { const heading = [...document.querySelectorAll("main h2, main h3")].find((h) => window.__e2e.visible(h) && window.__e2e.norm(h.textContent) === "two-step verification"); if (!heading) throw new Error("No Two-step verification heading"); heading.scrollIntoView({ block: "start", behavior: "instant" }); window.scrollBy({ top: -140, behavior: "instant" }); return true; }`,
      );
      await page.pause(300);
    },
  },
  {
    kind: "shot",
    id: "two-step-dialog",
    look: "focus",
    title: "Turning on two-step verification",
    alt: "The first step of turning on two-step verification: the choice between a passkey and an authenticator app as the second step.",
    pages: ["/docs/help/privacy-and-security/two-step-verification"],
    route: "/settings/account",
    steps: async (page) => {
      await page.click("button", "Turn on", { exact: true });
      await waitDialog(page);
      await page.waitQuiet();
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "passkeys",
    look: "window",
    title: "Passkeys on the account",
    alt: "The Two-step verification section of Profile & security, where passkeys live: the Passkeys row with a passkey named Work laptop, when it was added, its options menu and the Add passkey button, between the two-step verification switch and the authenticator app.",
    pages: ["/docs/help/privacy-and-security/passkeys"],
    route: "/settings/account",
    steps: async (page) => {
      await page.scrollTo("text", "Passkeys");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 120`),
      );
      await page.pause(300);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Two-step verification",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "notifications",
    look: "window",
    title: "Notification settings",
    alt: "The Notifications page: email alerts for scan milestones and form submissions with their switches, and the Slack and Discord options.",
    pages: ["/docs/notifications"],
    route: "/settings/notifications",
  },
  {
    kind: "shot",
    id: "preferences",
    look: "window",
    title: "Preferences",
    alt: "The Preferences page: the app's language, the light, dark and system theme choices, and keyboard shortcuts.",
    pages: ["/docs/help/account-and-billing/sign-in"],
    route: "/settings/general",
  },

  // ─── What a scanner can see ─────────────────────────────────────────────
  {
    kind: "shot",
    id: "scan-password",
    look: "window",
    title: "A password-protected code, as scanned",
    alt: "What a phone shows after scanning a password-protected code: the message This QR code is password protected, a password field and a Continue button.",
    pages: [
      "/docs/help/dynamic-codes/password",
      "/docs/help/troubleshooting/error-pages",
    ],
    route: "/q/Vb6Nf2s",
    // What someone who scanned the code sees: never signed in.
    signedIn: false,
    viewport: PHONE,
  },
  {
    kind: "shot",
    id: "scan-ended",
    look: "window",
    title: "An ended campaign, as scanned",
    alt: "What a phone shows after scanning a code whose end date has passed: the message This campaign has ended.",
    pages: [
      "/docs/help/troubleshooting/error-pages",
      "/docs/help/dynamic-codes/pause-schedule-limit",
    ],
    route: "/q/Jd3Xr5p",
    // What someone who scanned the code sees: never signed in.
    signedIn: false,
    viewport: PHONE,
  },
  {
    kind: "shot",
    id: "scan-paused",
    look: "window",
    title: "A paused code, as scanned",
    alt: "What a phone shows after scanning a paused code: the message This campaign is paused.",
    pages: [
      "/docs/help/troubleshooting/error-pages",
      "/docs/help/dynamic-codes/pause-schedule-limit",
    ],
    route: "/q/Ym8Kt1u",
    // What someone who scanned the code sees: never signed in.
    signedIn: false,
    viewport: PHONE,
  },
  {
    kind: "shot",
    id: "scan-not-started",
    look: "window",
    title: "A scheduled code before its start, as scanned",
    alt: "What a phone shows after scanning a code whose start date is in the future: the message This campaign hasn't started yet.",
    pages: [
      "/docs/help/troubleshooting/error-pages",
      "/docs/help/dynamic-codes/pause-schedule-limit",
    ],
    route: "/q/Cn9Lp4r",
    // What someone who scanned the code sees: never signed in.
    signedIn: false,
    viewport: PHONE,
  },
  {
    kind: "shot",
    id: "scan-not-found",
    look: "window",
    title: "A deleted or unknown code, as scanned",
    alt: "What a phone shows after scanning a code that no longer exists: the message QR code not found.",
    pages: [
      "/docs/help/troubleshooting/error-pages",
      "/docs/help/dynamic-codes/archive-and-delete",
    ],
    route: "/q/nothere",
    // What someone who scanned the code sees: never signed in.
    signedIn: false,
    viewport: PHONE,
  },

  // ─── Added for the pages' markers (phase 2) ─────────────────────────────
  {
    kind: "shot",
    id: "scan-score-panel",
    look: "focus",
    title: "The Will it scan? panel",
    alt: "The Will it scan? panel of the playground, opened from the Scan score badge: the list of checks on the current design, each marked as passed or needing attention.",
    pages: ["/docs/help/designing/scan-score"],
    route: "/playground",
    steps: async (page) => {
      await playgroundWithLink(page);
      await page.click("button", "Scan score");
      await page.waitFor(`() => !!document.querySelector('[role="dialog"]')`);
      await page.pause(400);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "playground-download-print",
    look: "focus",
    title: "The Print-ready tab of the download dialog",
    alt: "The Print-ready tab of the Download QR code dialog: the scanning distance, the code's printed width, the color mode and bleed, with the download button.",
    pages: ["/docs/help/getting-started/download-and-print"],
    route: "/playground",
    steps: async (page) => {
      await playgroundWithLink(page);
      // The editor's main action, named after the chosen format.
      await page.click("button", "Download PNG", { exact: true });
      await waitDialog(page);
      await page.click("tab", "Print-ready");
      await page.pause(500);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "themes-menu",
    look: "focus",
    title: "A saved theme's menu",
    alt: "The menu of a saved theme on the Themes page, open: edit it in the playground, rename it, remove it as the default, copy its link, publish it to the community or delete it.",
    pages: ["/docs/help/designing/save-a-design"],
    route: "{ws}/themes",
    steps: async (page) => {
      await page.pointerClick("button", "Actions for Harbor Lane brand");
      await page.waitFor(`() => !!document.querySelector('[role="menu"]')`);
      await page.pause(400);
    },
    focus: MENU,
  },
  {
    kind: "shot",
    id: "use-a-link-from",
    look: "focus",
    title: "Use a link from…",
    alt: "The Use a link from… menu of the playground's URL form before any account is connected: Connect an account, for Bitly, Rebrandly, Short.io and two more.",
    pages: ["/docs/short-links-and-file-pickers"],
    route: "/playground",
    steps: async (page) => {
      await playgroundWithLink(page);
      await page.pointerClick("button", "Use a link from");
      await page.waitFor(
        `() => !!document.querySelector('[role="menu"], [role="dialog"], [role="listbox"]')`,
      );
      await page.pause(400);
    },
    focus: {
      find: "css",
      name: '[role="menu"], [role="dialog"], [role="listbox"]',
    },
  },
  {
    kind: "shot",
    id: "when-people-scan",
    look: "window",
    title: "When people scan",
    alt: "The When people scan card on a code's Analytics tab: scans by hour of the day and by weekday, as bar charts.",
    pages: ["/docs/tracking-and-conversions", "/docs/help/dynamic-codes/scans"],
    route: "{ws}/codes/shots_code_loyalty",
    viewport: TALL,
    steps: async (page) => {
      await codeTab("Analytics")(page);
      await page.waitText("When people scan", 30_000);
      await page.scrollTo("text", "When people scan");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 120`),
      );
      await page.pause(500);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "When people scan",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "short-link-domain-picker",
    look: "focus",
    title: "Picking the short link domain",
    alt: "The Edit dynamic QR code dialog with the Short link domain list open: the default qrdx.dev/q/ and the workspace's verified custom domain.",
    pages: ["/docs/custom-domains", "/docs/help/domains/custom-domains"],
    route: "{ws}/codes/shots_code_loyalty",
    viewport: TALL,
    steps: async (page) => {
      await page.click("button", "Edit link", { exact: true });
      await waitDialog(page);
      await page.waitQuiet(15_000);
      await page.pointerClick("css", '[role="dialog"] [role="combobox"]');
      await page.pause(600);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "routing-add-rule",
    look: "focus",
    title: "Adding a routing rule",
    alt: "The Add rule menu of the Smart routing panel, open, listing the rule templates to start from.",
    pages: ["/docs/help/dynamic-codes/routing"],
    route: "{ws}/codes/shots_code_loyalty",
    viewport: TALL,
    steps: async (page) => {
      await codeTab("Settings")(page);
      await page.waitText("Add rule");
      await page.scrollTo("button", "Add rule");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 1200`),
      );
      await page.pointerClick("button", "Add rule");
      await page.waitFor(
        `() => !!document.querySelector('[role="menu"], [role="dialog"]')`,
      );
      await page.pause(400);
    },
    focus: { find: "css", name: '[role="menu"], [role="dialog"]' },
  },
  {
    kind: "shot",
    id: "precise-location-panel",
    look: "window",
    title: "The Precise location panel",
    alt: "The Precise location panel on a code's Settings tab: the Ask scanners for precise location switch and what scanners see when it is on.",
    pages: ["/docs/precise-location"],
    route: "{ws}/codes/shots_code_loyalty",
    viewport: TALL,
    steps: async (page) => {
      await codeTab("Settings")(page);
      await page.waitText("Precise location");
      await page.scrollTo("text", "Precise location");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 120`),
      );
      await page.pause(400);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Precise location",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "pixels-panel",
    look: "window",
    title: "The Tracking pixels panel",
    alt: "The Tracking pixels panel on a hosted page code's Settings tab, with a Google Analytics 4 measurement ID and a Meta pixel ID filled in, the other pixel fields empty, and the cookie consent banner setting under them.",
    pages: ["/docs/tracking-and-conversions"],
    route: "{ws}/codes/shots_code_menu",
    viewport: TALL,
    steps: async (page) => {
      await codeTab("Settings")(page);
      await page.waitText("Tracking pixels");
      // Invented ids in the formats the fields take.
      await page.fill("Google Analytics 4 measurement ID", "G-7KQ2HX9LMD");
      await page.fill("Meta (Facebook) pixel ID", "482915630274819");
      await page.pause(400);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Tracking pixels",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "share-analytics-dialog",
    look: "focus",
    title: "Sharing a code's analytics",
    alt: "The Share analytics dialog of a code: what the public, read-only page shows and never shows, and the Public analytics page switch, off.",
    pages: ["/docs/client-reports"],
    route: "{ws}/codes/shots_code_loyalty",
    steps: async (page) => {
      await page.pointerClick("button", "Code actions");
      await page.waitFor(`() => !!document.querySelector('[role="menu"]')`);
      await page.click("menuitem", "Share analytics");
      await waitDialog(page);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "form-editor",
    look: "window",
    title: "Editing a form block",
    alt: "The page editor with the Form block open: its title and intro, then its questions, each with a type, the question, help text and a Required switch, next to the phone preview.",
    pages: ["/docs/help/pages-and-forms/forms", "/docs/forms-and-pages"],
    route: "{ws}/pages/shots_page_feedback",
    viewport: TALL,
    steps: async (page) => {
      await page.clickText("Form");
      await page.pause(900);
      await page.waitQuiet();
    },
  },
  {
    kind: "shot",
    id: "workspace-switcher",
    look: "focus",
    title: "The workspace switcher",
    alt: "The workspace switcher at the top of the sidebar, open: the person's own workspace and Harbor Lane Coffee, Create workspace, and links to Plan & usage, Team members and Settings.",
    pages: ["/docs/teams", "/docs/help/teams/create-and-invite"],
    route: "{ws}",
    steps: async (page) => {
      await page.pointerClick("button", "Switch workspace");
      await page.waitFor(
        `() => !!document.querySelector('[role="menu"], [role="dialog"]')`,
      );
      await page.pause(400);
    },
    focus: { find: "css", name: '[role="menu"], [role="dialog"]' },
  },
  {
    kind: "shot",
    id: "create-workspace-dialog",
    look: "focus",
    title: "Creating a workspace",
    alt: "The Create workspace dialog: the Workspace name and Workspace URL fields and the Create button.",
    pages: ["/docs/help/teams/create-and-invite"],
    route: "{ws}",
    steps: async (page) => {
      await page.pointerClick("button", "Switch workspace");
      await page.waitFor(
        `() => !!document.querySelector('[role="menu"], [role="dialog"]')`,
      );
      await page.click("menuitem", "Create workspace");
      await waitDialog(page);
      await page
        .fill("Workspace name", "Harbor Lane Events")
        .catch(() => undefined);
      await page.pause(400);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "workspace-danger-zone",
    look: "window",
    title: "Leaving or deleting a workspace",
    alt: "The Danger zone at the bottom of a workspace's General settings for its only owner: Leave workspace, with the note to make another member an owner first, and Delete workspace, with what deleting does and its button.",
    pages: ["/docs/help/teams/seats"],
    route: "{ws}/settings",
    steps: async (page) => {
      await page.scrollTo("button", "Delete workspace");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 300`),
      );
      await page.pause(300);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Danger zone",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "affiliate-settings",
    look: "window",
    title: "The affiliate program page",
    alt: "The Affiliate program page in Settings for an approved affiliate: the referral link with its Copy button, the code with Change once, counts of link visits, sign-ups and paying customers, and the earnings on hold, payable and paid.",
    pages: ["/docs/help/account-and-billing/affiliate-program"],
    route: "/settings/affiliate",
    viewport: TALL,
    steps: async (page) => {
      await page.waitText("Your referral link");
    },
  },
  {
    kind: "shot",
    id: "pricing-page",
    look: "window",
    title: "The pricing page",
    alt: "The pricing page in US$: the Monthly and Yearly choice, the currency choice of US$, euros for the EU and EEA, or rupees for India, and the Free, Pro, Business and Enterprise plans side by side with Start free, Upgrade to Pro, Upgrade to Business and Contact us.",
    pages: ["/docs/help/account-and-billing/change-plan"],
    // The pricing page belongs to the marketing site, which isn't in this
    // repository (the app redirects /pricing there): the public page, read
    // only and signed out, in US$ through its own "Show prices in US$" link,
    // whatever country the capture runs from.
    route: "https://qrdx.dev/pricing?currency=usd",
    signedIn: false,
    viewport: TALL,
  },
  {
    kind: "shot",
    id: "sign-in-page",
    look: "window",
    title: "The sign-in page",
    alt: "The sign-in page: the Google and GitHub buttons, the email field with its Continue button, Sign in with SSO under it, and a QR code for qrdx.dev beside the form.",
    pages: ["/docs/help/account-and-billing/sign-in"],
    route: "/sign-in",
    signedIn: false,
  },
  {
    kind: "shot",
    id: "sign-in-code-step",
    look: "window",
    title: "Waiting for the sign-in code",
    alt: "The sign-in page after Email me a code: the Check your email step with the six-digit code field and the option to use a different email.",
    pages: ["/docs/help/troubleshooting/emails"],
    route: "/sign-in",
    signedIn: false,
    steps: async (page) => {
      await requestSignInCode(page, "noor@harborlane.example");
      await page.waitText("Check your email", 30_000);
      await page.pause(400);
    },
  },
  {
    kind: "shot",
    id: "two-step-card",
    look: "window",
    title: "The Two-step verification card",
    alt: "The Two-step verification section in Profile & security: two-step verification off with its Turn on button, and under it the passkeys and the authenticator app that can be the second step.",
    pages: ["/docs/help/privacy-and-security/two-step-verification"],
    route: "/settings/account",
    steps: async (page) => {
      await page.scrollTo("text", "Two-step verification");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 120`),
      );
      await page.pause(300);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Two-step verification",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "add-passkey-dialog",
    look: "focus",
    title: "Adding a passkey",
    alt: "The Add a passkey step: a Name field for the passkey and the Continue button that asks the browser for it.",
    pages: ["/docs/help/privacy-and-security/passkeys"],
    route: "/settings/account",
    steps: async (page) => {
      await page.click("button", "Add passkey");
      await waitDialog(page);
      await page.fill("Name", "Front desk tablet").catch(() => undefined);
      await page.pause(300);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "sessions-card",
    look: "window",
    title: "Where you are signed in",
    alt: "The Sessions section in Profile & security: the devices signed in to the account and the Sign out everywhere else button.",
    pages: ["/docs/help/privacy-and-security/account-security"],
    route: "/settings/account",
    steps: async (page) => {
      await page.scrollTo("button", "Sign out everywhere else");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 300`),
      );
      await page.pause(300);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Sessions",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "your-data-card",
    look: "window",
    title: "Your data",
    alt: "The Your data section in Profile & security: what the download holds, and the Download my data button.",
    pages: ["/docs/help/account-and-billing/export-your-data"],
    route: "/settings/account",
    steps: async (page) => {
      await page.scrollTo("button", "Download my data");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 300`),
      );
      await page.pause(300);
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Your data",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "report-abuse-form",
    look: "window",
    title: "Reporting a code",
    alt: "The Report abuse page: the field for the link, the choice of reason and an optional note, with the Send report button.",
    pages: ["/docs/help/privacy-and-security/report-abuse"],
    route: "/report-abuse",
    signedIn: false,
  },

  // ─── Clips ──────────────────────────────────────────────────────────────
  // ─── Developers ──────────────────────────────────────────────────────────
  {
    kind: "shot",
    id: "api-key-form-access",
    look: "focus",
    title: "Choosing what an API key can do",
    alt: "The Create API key dialog with Custom picked under Access: below Full access and Read only, a checkbox for each scope the key can have.",
    pages: ["/docs/developers/api-keys"],
    route: "{ws}/settings/developers",
    viewport: TALL,
    steps: async (page) => {
      await page.click("button", "Create key", { exact: true });
      await waitDialog(page);
      await page.fill("Name", "Order sync");
      await page.clickText("Custom");
      await page.pause(500);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "oauth-new-app-form",
    look: "window",
    title: "Registering an OAuth app",
    alt: "The New OAuth app form: App details with a logo, name, description and website, and OAuth with the redirect URIs, a checkbox for each scope and the Require PKCE switch.",
    pages: ["/docs/developers/build-an-integration"],
    route: "{ws}/settings/developers/new",
    viewport: { width: 1440, height: 1500 },
    steps: async (page) => {
      await page.waitText("Redirect URIs");
      await page.fill("Name", "Harbor Lane Orders");
      await page.fill(
        "Description",
        "Adds a QR code to every online order receipt.",
      );
      await page.fill("Website", "https://harborlane.example");
      await page.fill(
        "Redirect URIs",
        "https://orders.harborlane.example/oauth/callback",
      );
      // Scopes: the profile (ticked already) and reading codes.
      await page.evaluate(
        `() => { const row = [...document.querySelectorAll("main label")].find((label) => label.innerText.includes("codes:read")); (row.querySelector('[role="checkbox"], input') ?? row).click(); return true; }`,
      );
      await page.pause(400);
    },
  },
  {
    kind: "shot",
    id: "oauth-app-credentials",
    look: "window",
    title: "An OAuth app's credentials",
    alt: "The Credentials section of an OAuth app's page: the client ID with a copy button, and the client secret, hidden, with Regenerate secret.",
    pages: ["/docs/developers/build-an-integration"],
    route: "{ws}/settings/developers/shots_app_orders",
    steps: async (page) => {
      await page.waitText("Client secret");
    },
    capture: {
      kind: "element",
      find: "section",
      name: "Credentials",
      margin: 16,
    },
  },
  {
    kind: "shot",
    id: "oauth-consent-screen",
    look: "window",
    title: "The consent screen of an OAuth app",
    alt: "The consent screen for an app QRdx hasn't reviewed: the app's name, who built it and its website, an Unverified app note, the permissions it asks for, the signed-in account with Switch, and the Cancel and Authorize buttons.",
    pages: ["/docs/developers/build-an-integration"],
    route: `/api/oauth/authorize?client_id=qrdx_app_harborlaneorders&redirect_uri=${encodeURIComponent("https://orders.harborlane.example/oauth/callback")}&response_type=code&scope=${encodeURIComponent("profile:read codes:read codes:write")}&state=docs&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256`,
    viewport: { width: 1000, height: 980 },
    steps: async (page) => {
      await page.waitText("Authorize");
    },
  },
  // The three below create something (a dynamic code, a key, an endpoint)
  // to show the screen that follows. They run last; reseed (`shots:db seed`)
  // before the next full run so the lists, counts and audit log are the
  // seed's again.
  {
    kind: "shot",
    id: "playground-dynamic-on",
    look: "window",
    title: "Dynamic picked",
    alt: "The playground's Content step after picking Dynamic: under the Static or Dynamic choice, the code's short link with a copy button, Save design to code, Link options and Scans & settings, and the preview now encodes the short link.",
    pages: ["/docs/help/dynamic-codes/create"],
    route: "/playground",
    steps: async (page) => {
      await playgroundWithLink(page);
      await page.click("button", "Dynamic");
      await page.pause(1500);
      await page.waitQuiet();
    },
  },
  {
    kind: "shot",
    id: "api-key-copy-dialog",
    look: "focus",
    title: "Copying a new API key",
    alt: "The Copy your API key dialog right after a key is created: the key, shown this once, with a copy button, and a curl command under it that creates a dynamic code with the key.",
    pages: ["/docs/developers/quickstart"],
    route: "{ws}/settings/developers",
    viewport: TALL,
    steps: async (page) => {
      await page.click("button", "Create key", { exact: true });
      await waitDialog(page);
      await page.fill("Name", "Order sync");
      await page.click("button", "Create key", {
        exact: true,
        within: "Create API key",
      });
      await page.waitText("Copy your API key", 30_000);
      // The field arrives with its text selected: show it plain.
      await page.evaluate(
        `() => { getSelection()?.removeAllRanges(); document.activeElement?.blur?.(); return true; }`,
      );
      await page.pause(600);
    },
    focus: DIALOG,
  },
  {
    kind: "shot",
    id: "webhook-signing-secret",
    look: "focus",
    title: "A new endpoint's signing secret",
    alt: "The Endpoint added dialog right after an endpoint is saved: the signing secret that verifies every delivery, with a copy button, a note about the X-QRdx-Signature header, and Done.",
    pages: ["/docs/webhooks"],
    route: "{ws}/settings/webhooks",
    steps: async (page) => {
      await page.click("button", "Add endpoint", { exact: true });
      await waitDialog(page);
      // The app resolves the host before it saves: example.com exists (and
      // is reserved for examples); the café's invented host doesn't.
      await page.fill("Endpoint URL", "https://example.com/webhooks/qrdx");
      await page.click("button", "Add endpoint", {
        exact: true,
        within: "Add webhook endpoint",
      });
      await page.waitText("Endpoint added", 30_000);
      // The field arrives with its text selected: show it plain.
      await page.evaluate(
        `() => { getSelection()?.removeAllRanges(); document.activeElement?.blur?.(); return true; }`,
      );
      await page.pause(600);
    },
    focus: DIALOG,
  },
  {
    kind: "clip",
    id: "first-code",
    title: "Making a first code in the playground",
    alt: "In the playground, a website address is typed in and the live preview becomes a real code, Continue to design opens the styles, two styles are tried, and Download PNG opens the download dialog.",
    pages: [
      "/docs/help/getting-started/first-qr-code",
      "/docs/getting-started",
    ],
    route: "/playground",
    steps: async (page) => {
      // The playground keeps what was typed in the browser, and the runner
      // clears it between jobs, not between themes: each theme starts from
      // the sample.
      await page.evaluate(`() => { localStorage.clear(); return true; }`);
      await page.open("/playground");
      await page.waitFor(
        `() => !!(window.__e2e && window.__e2e.byRole("tab", "content"))`,
        60_000,
      );
    },
    record: async (page) => {
      await page.pointerClick("label", "Website address");
      await page.type("example.com/menu");
      await page.pause(1400);
      // The three steps in order: the Design step's styles, then the download.
      await page.click("button", "Continue to design", { exact: true });
      await page.pause(1200);
      await page.click("button", "Apply the Harbor style");
      await page.pause(1600);
      await page.click("button", "Apply the Modern style");
      await page.pause(1600);
      await page.click("button", "Download PNG", { exact: true });
      await page.pause(2200);
    },
    tail: 1.5,
  },
  {
    kind: "clip",
    id: "change-destination",
    title: "Changing a printed code's destination",
    alt: "On a dynamic code's page, Edit link is opened, the destination address is replaced with a new one and the change is saved; the printed code stays the same.",
    pages: [
      "/docs/help/dynamic-codes/change-the-link",
      "/docs/dynamic-qr-codes",
    ],
    route: "{ws}/codes/shots_code_window",
    steps: async (page) => {
      // The first theme saves the new address: the seed's goes back
      // (unrecorded), so the second theme records the same change.
      if (
        await page.evaluate<boolean>(
          `() => document.body.innerText.includes("harborlane.example/winter-blend")`,
        )
      ) {
        await page.click("button", "Edit link", { exact: true });
        await waitDialog(page);
        await page.fill(
          "Destination URL",
          "https://harborlane.example/spring-blend",
        );
        await page.click("button", "Save changes");
        await page.waitText("Changes saved", 30_000);
        await page.open("{ws}/codes/shots_code_window");
      }
    },
    record: async (page) => {
      await page.pause(600);
      await page.click("button", "Edit link", { exact: true });
      await waitDialog(page);
      await page.pause(900);
      await page.pointerClick("label", "Destination URL");
      await page.evaluate(
        `() => { const el = document.activeElement; if (el && "select" in el) el.select(); return true; }`,
      );
      await page.type("https://harborlane.example/winter-blend");
      await page.pause(1200);
      await page.click("button", "Save changes");
      await page.pause(2500);
    },
    tail: 1.5,
  },
  {
    kind: "clip",
    id: "add-routing-rule",
    title: "Adding a routing rule",
    alt: "In a code's Settings tab, Add rule opens the Start from menu, the Country template is picked, and the new rule's country codes and destination are typed in, with Save rules ready.",
    pages: ["/docs/help/dynamic-codes/routing", "/docs/smart-routing"],
    route: "{ws}/codes/shots_code_sleeve",
    steps: async (page) => {
      await codeTab("Settings")(page);
      await page.waitText("Add rule");
      // The panels above it load late: scroll once they have.
      await page.waitQuiet();
      await page.pause(800);
      await page.scrollTo("text", "Smart routing");
      await page.scrollWindow(
        await page.evaluate<number>(`() => window.scrollY - 120`),
      );
    },
    record: async (page) => {
      await page.pause(600);
      // Add rule opens the Start from menu (a Radix menu: a real pointer click).
      await page.pointerClick("button", "Add rule");
      await page.waitFor(`() => !!document.querySelector('[role="menu"]')`);
      await page.pause(1400);
      await page.click("menuitem", "Country", { exact: true });
      await page.pause(1200);
      await page.pointerClick("label", "Country codes");
      await page.type("PT, ES");
      await page.pause(800);
      await page.pointerClick("label", "Destination URL");
      await page.type("https://harborlane.example/menu-iberia");
      await page.pause(2000);
    },
    tail: 2,
  },
  {
    kind: "clip",
    id: "create-page",
    title: "Creating a page from a template",
    alt: "On the Pages & forms list, New page opens the page types, Menu is chosen, the Café starting point is kept, the page is named Spring menu and Create page opens the editor with the page's blocks and its phone preview.",
    pages: ["/docs/help/pages-and-forms/create-a-page", "/docs/landing-pages"],
    route: "{ws}/pages",
    steps: async (page) => {
      // The first theme creates a page: it goes (unrecorded), so the second
      // theme starts from the seed's list too.
      if (
        await page.evaluate<boolean>(
          `() => document.body.innerText.includes("Spring menu")`,
        )
      ) {
        await page.evaluate(
          `() => { let node = window.__e2e.byText("Spring menu"); while (node && !node.querySelector('button[aria-label="More actions"]')) node = node.parentElement; node.querySelector('button[aria-label="More actions"]').setAttribute("data-shots-target", "1"); return true; }`,
        );
        await page.pointerClick("css", "[data-shots-target]");
        await page.waitFor(`() => !!document.querySelector('[role="menu"]')`);
        await page.click("menuitem", "Delete page");
        await waitDialog(page);
        await page.click("button", "Delete page", {
          exact: true,
          within: '[role="alertdialog"]',
        });
        await page.waitFor(
          `() => !document.body.innerText.includes("Spring menu")`,
          30_000,
        );
        // A fresh list, without the "Page deleted" toast.
        await page.open("{ws}/pages");
      }
    },
    record: async (page) => {
      await page.pause(600);
      await page.click("button", "New page", { exact: true });
      await page.pause(3000);
      await page.clickText("Menu");
      await page.pause(2500);
      // The starting point step: the first (Café) is picked already.
      await page.pointerClick("label", "Name");
      await page.type("Spring menu");
      await page.pause(800);
      await page.click("button", "Create page", { exact: true });
      await page.waitText("Blocks", 30_000);
      await page.pause(3500);
    },
    tail: 2.5,
  },
];
