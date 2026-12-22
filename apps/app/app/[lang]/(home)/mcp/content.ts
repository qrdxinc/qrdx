// The /mcp page's copy that the Markdown version (/mcp.md,
// lib/agents/markdown-pages.ts) repeats, kept in one place.
import { MCP_REGISTRY_NAME } from "@repo/config";
import {
  ArchiveAdd,
  Bank,
  Barcode,
  Book,
  Brush2,
  Category,
  Chart2,
  Coffee,
  ColorSwatch,
  DocumentDownload,
  DocumentText,
  Edit2,
  type Icon,
  Link21,
  Location,
  MagicStar,
  MessageText,
  People,
  Personalcard,
  Save2,
  ScanBarcode,
  SearchNormal1,
  Sms,
  TableDocument,
  TaskSquare,
  TicketStar,
  UserSquare,
  Wifi,
} from "iconsax-reactjs";
import type { CardIcon } from "@/components/sections/tools/cards";

export const MCP_INTRO =
  "MCP (Model Context Protocol) lets AI assistants use outside tools. Connect QRdx once, ask for a QR code in plain words, and get the image in the chat.";

export const MCP_STEPS: { title: string; body: string }[] = [
  {
    title: "Add the server",
    body: "One command or a few lines of config in Claude, Cursor, VS Code or any other MCP app. No account or API key.",
  },
  {
    title: "Ask your assistant",
    body: "In plain words: the link or details to encode, colors and shape. It picks the right QRdx tool.",
  },
  {
    title: "Get a QR code back",
    body: "A PNG image in the chat, plus SVG, PNG, WebP, TIFF and EPS links ready for Markdown, HTML or print. Apps that support MCP Apps also show the code as a card you can save or open in the editor.",
  },
];

/** The tool list's groups, in the order the page shows them. */
export const MCP_TOOL_GROUPS = [
  "design",
  "payloads",
  "codes",
  "community",
  "more",
] as const;

export const MCP_TOOLS: {
  name: string;
  title: string;
  /** One line (at most 12 words) for the compact list; the description opens under it. */
  summary: string;
  group: (typeof MCP_TOOL_GROUPS)[number];
  description: string;
  icon: CardIcon;
  /**
   * Needs a QRdx API key on the connection, and the server lists it only to
   * connections that send one. The rest work without one
   * (tests/api/mcp.test.ts checks this against the registered tools).
   */
  needsKey?: true;
  /**
   * Listed to everyone, but acts on the person's QRdx workspace: the first
   * call asks them to sign in (app/api/mcp/auth.ts SIGN_IN_MCP_TOOLS).
   */
  needsSignIn?: true;
}[] = [
  {
    name: "design_qr",
    title: "Design a QR code",
    summary: "Any content type, styled and repaired until it scans Great.",
    group: "design",
    description:
      "Any content type (link, Wi-Fi, contact, payment, social and more) with the style your assistant picks: colours and gradients, shapes, a frame with its text or a community frame, a border, a logo icon. Can start from a built-in theme or a community item. Validates the content like the editor, checks the scan score and repairs the style until it is Great. Returns the score, what changed, the style JSON, a playground link, a PNG and the SVG.",
    icon: Brush2,
  },
  {
    name: "list_options",
    title: "List design options",
    summary: "Every value design_qr accepts, from content types to themes.",
    group: "design",
    description:
      "Every value design_qr accepts: content types and their fields, shapes, frames, borders, logo icons, built-in themes, error correction levels and limits.",
    icon: Category,
  },
  {
    name: "generate_qr_code",
    title: "Generate a QR code",
    summary: "Renders a code with PNG, SVG, WebP, TIFF and EPS links.",
    group: "design",
    description:
      "Renders the code and returns a PNG image plus public SVG, PNG, WebP, TIFF and EPS image URLs ready for Markdown, HTML or print. Takes the image API options: colors or gradients, body, eye and dot shapes, error correction, margin, a border, a frame and a logo icon, or a whole style from design_qr. Set include_svg for the SVG markup.",
    icon: ScanBarcode,
  },
  {
    name: "create_dynamic_code",
    title: "Create a dynamic code",
    summary: "A code with a short link you can point elsewhere later.",
    group: "codes",
    description:
      "A dynamic QR code in your QRdx workspace: it holds a short link, so where it goes can change after printing, and its scans are counted. Returns the short link, the code as a PNG and a link to it in your dashboard. Your app asks you to sign in to QRdx the first time; plan limits apply as in the dashboard.",
    icon: Link21,
    needsSignIn: true,
  },
  {
    name: "update_code_destination",
    title: "Change where a code goes",
    summary: "Points a dynamic code at a new address; the print stays.",
    group: "codes",
    description:
      "Points one of your dynamic codes at a new address. The printed code stays the same. The new address is checked like a new code's.",
    icon: Edit2,
    needsSignIn: true,
  },
  {
    name: "get_code_stats",
    title: "Scan stats",
    summary: "Scans, visitors, top countries and devices for one code.",
    group: "codes",
    description:
      "Scans and unique visitors for one of your dynamic codes over a range your plan keeps, with the top countries, devices and scans per day. Never single scans or precise locations.",
    icon: Chart2,
    needsSignIn: true,
  },
  {
    name: "list_codes",
    title: "List your codes",
    summary: "Your dynamic codes with their links, status and scans.",
    group: "codes",
    description:
      "Your dynamic codes with their short links, destinations, status and scan counts, to find one by name or link.",
    icon: TaskSquare,
    needsSignIn: true,
  },
  {
    name: "get_brand_kit",
    title: "Get the Brand Kit",
    summary: "Approved colors, logos, frames and the minimum scan score.",
    group: "codes",
    description:
      "The workspace Brand Kit: approved colors, logos, fonts and frames, the design lock, and the minimum scan score. Use it so automated designs stay on-brand.",
    icon: TaskSquare,
    needsSignIn: true,
  },
  {
    name: "search_community",
    title: "Search the community",
    summary: "Finds CC0 frames and themes by words, type or tag.",
    group: "community",
    description:
      "Finds community frames and themes, free under CC0, by words, type or tag. Item text is written by members and comes back short, without links.",
    icon: SearchNormal1,
  },
  {
    name: "get_community_item",
    title: "Get a community item",
    summary: "One frame or theme with the style it applies.",
    group: "community",
    description:
      "One frame or theme with the style it applies, ready to pass to design_qr or generate_qr_code.",
    icon: People,
  },
  {
    name: "save_template",
    title: "Save as a theme",
    summary: "Saves a design as a theme in your workspace.",
    group: "more",
    description:
      "Saves a design as a theme in your workspace, under the plan's saved-theme limit. Listed once the connection has a QRdx API key.",
    icon: Save2,
    needsKey: true,
  },
  {
    name: "generate_barcode",
    title: "Generate a barcode",
    summary: "Retail, shipping and 2D barcodes, with check digits verified.",
    group: "more",
    description:
      "EAN-13, UPC-A, UPC-E, EAN-8, ISBN, ISSN, ISMN, ITF-14, GS1-128, GS1 DataBar, GS1 DataBar Expanded, Code 128, Code 39, Code 93, Codabar, USPS Intelligent Mail, Data Matrix, PDF417, Aztec, Micro QR, rMQR, MaxiCode or DotCode. Checks the value (check digits, lengths, characters) and returns a PNG plus public SVG, PNG, PDF and other image URLs.",
    icon: Barcode,
  },
  {
    name: "save_barcode",
    title: "Save a barcode",
    summary: "Keeps a barcode in your workspace to edit later.",
    group: "more",
    description:
      "Keeps a barcode in your workspace's Barcodes to edit and download later. Listed once the connection has a QRdx API key.",
    icon: ArchiveAdd,
    needsKey: true,
  },
  {
    name: "generate_ai_art",
    title: "Generate AI art",
    summary: "Paints a code into AI artwork and checks that it scans.",
    group: "more",
    description:
      "Paints a QR code into AI artwork from your description, a scene or your photo, and checks that it scans. Each image uses one of your workspace's monthly AI art images and takes up to a minute. Listed once the connection has a QRdx API key.",
    icon: MagicStar,
    needsKey: true,
  },
  {
    name: "search_docs",
    title: "Search the docs",
    summary: "Finds the docs pages that answer a question, best first.",
    group: "community",
    description:
      "Finds QRdx docs pages for a question: how a feature works, API endpoints and fields, limits and plans, the React library. Returns titles, links and matching snippets, best first.",
    icon: Book,
  },
  {
    name: "read_docs_page",
    title: "Read a docs page",
    summary: "One docs page as Markdown, by its path or URL.",
    group: "community",
    description:
      "One docs page as Markdown, by the path search_docs returned or its URL. Long pages are cut with a link to the rest.",
    icon: DocumentText,
  },
  {
    name: "list_qr_styles",
    title: "List styles",
    summary: "Body patterns, eye shapes, frames, defaults and limits.",
    group: "design",
    description:
      "Body patterns, corner eye and eye dot shapes, built-in frames, error correction levels, defaults and limits.",
    icon: ColorSwatch,
  },
  {
    name: "qr_payload_wifi",
    title: "Wi-Fi network",
    summary: "A Wi-Fi network: WPA, WEP or open, hidden or not.",
    group: "payloads",
    description:
      "A WIFI: payload (WPA, WEP or open, optionally hidden) with special characters escaped.",
    icon: Wifi,
  },
  {
    name: "qr_payload_vcard",
    title: "Contact card",
    summary: "A vCard 3.0 contact with phones, email, website and address.",
    group: "payloads",
    description:
      "A vCard 3.0 contact: name, organization, title, phones, email, website, address and note.",
    icon: Personalcard,
  },
  // Added 2026-11-22 (payments)
  {
    name: "qr_payload_mecard",
    title: "Contact card (MeCard)",
    summary: "A MeCard contact: the vCard basics in fewer characters.",
    group: "payloads",
    description:
      "A MeCard contact: the same basics as a vCard in fewer characters, so the code is smaller.",
    icon: UserSquare,
  },
  {
    name: "qr_payload_email",
    title: "Email",
    summary: "A mailto: link with cc, bcc, subject and body.",
    group: "payloads",
    description: "A mailto: link with optional cc, bcc, subject and body.",
    icon: Sms,
  },
  {
    name: "qr_payload_sms",
    title: "Text message",
    summary: "A text message link, with or without the message.",
    group: "payloads",
    description:
      "An sms: link with an optional message, or the older SMSTO: form.",
    icon: MessageText,
  },
  {
    name: "qr_payload_geo",
    title: "Map location",
    summary: "A map location from latitude and longitude.",
    group: "payloads",
    description: "A geo: location from latitude and longitude.",
    icon: Location,
  },
  {
    name: "qr_payload_payment",
    title: "Payment",
    summary: "Bank, wallet and crypto payment codes, checked like the forms.",
    group: "payloads",
    description:
      "A Pix, SEPA, Swiss QR-bill, QR Platba, Swish, PayNow, PromptPay, VietQR or KHQR payment code, or a Lightning, XRP, Cardano, Tron, TON or Stellar request, checked like the playground's forms.",
    icon: Bank,
  },
];

export const MCP_FAQS: { question: string; answer: string }[] = [
  {
    question: "Can Claude make a QR code?",
    answer:
      "Yes, with the QRdx MCP server connected. A language model can't work out a QR code's pattern in its head, so a code it draws on its own rarely scans. Connected to QRdx, Claude calls a tool that renders a real, standard code and shows it in the chat. Add the server URL as a custom connector in Claude, or run the claude mcp add command in Claude Code; ChatGPT, Cursor and VS Code connect the same way.",
  },
  {
    question: "Is the QRdx MCP server free?",
    answer:
      "Yes. It's free and open source, and designing, rendering and checking codes needs no account. Those codes are static, so they never expire and have no scan limits. Dynamic codes live in a QRdx account, so making one asks you to sign in (or sign up) first; the plan's limits apply as in the dashboard.",
  },
  {
    question: "Does it need an API key?",
    answer:
      "No, for designing and rendering codes and browsing the community: the QRdx MCP server is public and free, and it keeps no session state. The dynamic-code tools need you signed in to QRdx instead, which your app asks for the first time you use one. Saving a design to your themes (save_template), saving a barcode (save_barcode), making AI art (generate_ai_art) and using a logo you uploaded need a QRdx API key, sent as Authorization: Bearer qrdx_… in your app's settings for the server. Your app sees those three tools once the key is set.",
  },
  {
    question: "Which AI tools does it work with?",
    answer:
      "Any MCP app that supports remote servers over Streamable HTTP, such as Claude, ChatGPT (as a custom MCP server, where your plan allows it), Claude Code, Cursor, VS Code, Devin Desktop (formerly Windsurf), Gemini CLI and Codex. Apps that only run local stdio servers can connect through the mcp-remote bridge.",
  },
  {
    question: "Can it add logos or gradients?",
    answer:
      "Yes. Linear and radial gradients, frames and borders work without a key, and so do the quick logo icons (Wi-Fi, link, phone and others). A logo you uploaded to QRdx works by its file id with your API key. QRdx never fetches a logo from a web address. Logo QR and Image QR art are made in the playground.",
  },
  {
    question: "Can it create dynamic QR codes?",
    answer:
      "Yes, once you sign in. create_dynamic_code makes a dynamic code in your QRdx workspace: the code holds a short link, so you can point it somewhere else later (update_code_destination) and see how often it's scanned (get_code_stats). The first time, your app asks you to sign in to QRdx, where new accounts sign up too.",
  },
  {
    question: "Does the code show up in the chat?",
    answer:
      "design_qr and generate_qr_code return the code as a PNG image, so apps that display images show it in the chat. Apps that support MCP Apps also show a QR card: the code, what it encodes (for Wi-Fi, the network name, never the password), its size or scan score, an Open in editor button, and PNG and SVG buttons where the app can save or open them. Apps without MCP Apps get the same text and image as before.",
  },
  {
    question: "Does QRdx store the codes I generate?",
    answer:
      "Not the static ones. The tools render images, format text and read the public community. Only these write anything: create_dynamic_code and update_code_destination (the dynamic code you ask for, in your workspace), and save_template and save_barcode (the theme or barcode you ask them to save, in the API key's workspace). generate_ai_art uses one of the workspace's monthly AI art images but keeps neither the image nor a photo you send. The image URLs the tools return contain the encoded data, so don't share them if the data is private, such as a Wi-Fi password.",
  },
  {
    question: "Are there limits?",
    answer:
      "Requests are limited to 120 per minute per IP address, and design_qr to 20. Calls with an API key also count toward the workspace's daily API quota. Very long data may not fit in a QR code; the tool then returns an error suggesting a lower error correction level.",
  },
  {
    question: "Is it in the MCP Registry?",
    answer: `Yes. The hosted server is listed in the official MCP Registry as ${MCP_REGISTRY_NAME}, so apps and directories that read the registry can find it there.`,
  },
  {
    question: "Can I run it myself?",
    answer:
      "Yes. The MCP server is part of the QRdx web app, so a self-hosted instance serves it at /api/mcp on your own domain.",
  },
];

export interface McpPrompt {
  title: string;
  prompt: string;
  icon: Icon;
}

/** Only things the QRdx MCP tools really do: render codes and build payloads. */
export const MCP_PROMPTS: McpPrompt[] = [
  {
    title: "Café menu",
    prompt:
      "Make a QR code for https://example.com/menu in black and gold, #c9a227 on #111111, with rounded modules.",
    icon: Coffee,
  },
  {
    title: "Guest Wi-Fi card",
    prompt:
      "Create a Wi-Fi QR code for the network Guest with the WPA password welcome-2026, to print for our front desk.",
    icon: Wifi,
  },
  {
    title: "Business card",
    prompt:
      "Make a contact QR code for Ada Lovelace, CTO at Example Inc, +1 555 0100, ada@example.com, in blue #155dfc.",
    icon: Personalcard,
  },
  {
    title: "Event check-in",
    prompt:
      "Create a QR code for https://example.com/checkin/conf-2026 with high error correction, so it still scans from a printed badge.",
    icon: TicketStar,
  },
  {
    title: "Codes from a list",
    prompt:
      "Make a QR code for each link and a Markdown table of the images: https://example.com/a, https://example.com/b, https://example.com/c.",
    icon: TableDocument,
  },
  {
    title: "Print-ready file",
    prompt:
      "Generate a 1024 px QR code for https://example.com with a 4-module margin and give me the EPS link.",
    icon: DocumentDownload,
  },
  {
    title: "Shop location",
    prompt:
      "Make a QR code that opens our shop at 51.5007, -0.1246 in a maps app, with circle-shaped modules.",
    icon: Location,
  },
  {
    title: "Feedback by email",
    prompt:
      "Create a QR code that opens an email to feedback@example.com with the subject Store feedback.",
    icon: Sms,
  },
  {
    title: "Text to join",
    prompt:
      "Make a QR code that opens a text message to +1 555 0199 with the message JOIN, for our loyalty club poster.",
    icon: MessageText,
  },
];
