// End-to-end checks of the playground against the running dev server, driven
// over the Chrome DevTools Protocol (no Playwright). For every QR type it
// picks the type in the UI, fills the form, decodes the live preview with jsQR
// and compares it with what the encoder produces for the same input. It also
// walks every Design picker option and every preset, downloads PNG/SVG/PDF/EPS,
// and checks copy, undo/redo and the type picker's search. "landing hand-offs"
// reads the home page's server HTML for its generator links, then clicks
// examples on the home and generator pages and checks the playground
// opens with their type, design and sample content. Those pages are the
// marketing site's: on a server without it (SITE_ORIGIN unset), / opens the
// playground, and the suite is skipped.
//
//   bun run --filter app test:e2e            (E2E_BASE_URL defaults to :3000)
//   E2E_SUITES="side panels" runs one suite; "languages" opens the playground
//   in es, ja, de and hi (lang, tab names, noindex, console)
//
// Skips (exit 0) when no server is running or Chrome isn't installed.
// Elements are found by role, label or text only.
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LOCALE_INFO, type Locale } from "@repo/i18n/config";
import { localizePath } from "@repo/i18n/paths";
import qrcodegen from "../../../packages/qrdx/src/codegen";
import { decodePng } from "../../../packages/qrdx/src/utils/png";
import {
  createImage,
  decodeQR,
  rasterizeSvg,
  simulateCamera,
} from "../../../packages/qrdx/tests/support/raster";
import { xmlProblems } from "../../../packages/qrdx/tests/support/xml";
import {
  CONTENT_TYPES_METADATA,
  type QRContentConfig,
} from "../types/qr-content";
import { encodeQRContent } from "../utils/qr-content-encoder";
import { findChrome, launch, PAGE_HELPERS, serverIsUp, sleep } from "./cdp.mjs";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ONLY = process.env.E2E_ONLY?.split(",").map((s) => s.trim());

type Result = { area: string; name: string; ok: boolean; detail?: string };
const results: Result[] = [];
const record = (area: string, name: string, ok: boolean, detail?: string) => {
  results.push({ area, name, ok, detail });
  console.log(
    `${ok ? "  ✓" : "  ✗"} ${area} › ${name}${detail ? ` — ${detail}` : ""}`,
  );
};

// ── Per-type form input (label text → value) and the matching config ─────────

interface TypeCase {
  label: string;
  /** Select fields (label → option text), chosen before the text fields */
  selects?: Record<string, string>;
  fields: Record<string, string>;
  switches?: string[];
  config: QRContentConfig;
}

const TYPE_CASES: Record<string, TypeCase> = {
  url: {
    label: "URL",
    fields: { "Website address": "qrdx.dev/pricing?plan=pro#faq" },
    config: { type: "url", url: "qrdx.dev/pricing?plan=pro#faq" },
  },
  text: {
    label: "Plain Text",
    fields: { "Text Content": "Hello from QRdx 👋 ; , : \\" },
    config: { type: "text", text: "Hello from QRdx 👋 ; , : \\" },
  },
  email: {
    label: "Email",
    fields: {
      "Recipient Email": "hello@qrdx.dev",
      Subject: "Q&A? 50% off",
      Message: "line one\nline two",
    },
    config: {
      type: "email",
      recipient: "hello@qrdx.dev",
      subject: "Q&A? 50% off",
      body: "line one\nline two",
    },
  },
  phone: {
    label: "Phone",
    fields: { "Phone Number": "+1 (415) 555-0132" },
    config: { type: "phone", phoneNumber: "+1 (415) 555-0132" },
  },
  sms: {
    label: "SMS",
    fields: {
      "Phone Number": "+14155550132",
      Message: "See you at 5: bring snacks",
    },
    config: {
      type: "sms",
      phoneNumber: "+14155550132",
      message: "See you at 5: bring snacks",
    },
  },
  whatsapp: {
    label: "WhatsApp",
    fields: { "Phone Number": "+91 98765 43210", Message: "Hi & welcome 😀" },
    config: {
      type: "whatsapp",
      phoneNumber: "+91 98765 43210",
      message: "Hi & welcome 😀",
    },
  },
  wifi: {
    label: "WiFi",
    fields: { "Network Name": 'Café;Guest,"5G"', Password: "p;a:ss\\word" },
    switches: ["Hidden Network"],
    config: {
      type: "wifi",
      ssid: 'Café;Guest,"5G"',
      password: "p;a:ss\\word",
      encryption: "WPA",
      hidden: true,
    },
  },
  vcard: {
    label: "Contact",
    fields: {
      "First Name": "Zoë",
      "Last Name": "O'Brien; Jr",
      Organization: "Acme, Inc",
      Phone: "+441234567890",
      Email: "zoe@example.com",
      Website: "https://example.com",
      Address: "1 Main St, Springfield",
      Note: "Met at the conference",
    },
    config: {
      type: "vcard",
      firstName: "Zoë",
      lastName: "O'Brien; Jr",
      organization: "Acme, Inc",
      phone: "+441234567890",
      email: "zoe@example.com",
      url: "https://example.com",
      address: "1 Main St, Springfield",
      note: "Met at the conference",
    },
  },
  maps: {
    label: "Location",
    fields: { Location: "48.8584, 2.2945" },
    config: { type: "maps", location: "48.8584, 2.2945" },
  },
  facebook: {
    label: "Facebook",
    fields: { "Facebook Profile URL": "https://www.facebook.com/qrdx" },
    config: { type: "facebook", profileUrl: "https://www.facebook.com/qrdx" },
  },
  instagram: {
    label: "Instagram",
    fields: { "Instagram Username": "@qrdx" },
    config: { type: "instagram", username: "@qrdx" },
  },
  reddit: {
    label: "Reddit",
    fields: { Subreddit: "r/qrcodes" },
    config: { type: "reddit", subreddit: "r/qrcodes" },
  },
  tiktok: {
    label: "TikTok",
    fields: { "TikTok Username": "@qrdx" },
    config: { type: "tiktok", username: "@qrdx" },
  },
  twitter: {
    label: "Twitter / X",
    fields: { "Twitter / X Username": "@qrdx" },
    config: { type: "twitter", username: "@qrdx" },
  },
  linkedin: {
    label: "LinkedIn",
    fields: { "LinkedIn Profile URL": "https://www.linkedin.com/in/qrdx" },
    config: {
      type: "linkedin",
      profileUrl: "https://www.linkedin.com/in/qrdx",
    },
  },
  youtube: {
    label: "YouTube",
    fields: { "Video URL": "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
    config: {
      type: "youtube",
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    },
  },
  pinterest: {
    label: "Pinterest",
    fields: { "Pinterest Username": "qrdx" },
    config: { type: "pinterest", username: "qrdx" },
  },
  snapchat: {
    label: "Snapchat",
    fields: { "Snapchat Username": "qrdx" },
    config: { type: "snapchat", username: "qrdx" },
  },
  threads: {
    label: "Threads",
    fields: { "Threads Username": "@qrdx" },
    config: { type: "threads", username: "@qrdx" },
  },
  upi: {
    label: "UPI Payment",
    fields: {
      "UPI ID": "shop@okaxis",
      "Payee Name": "Chai Shop",
      "Amount (₹)": "49.50",
      Note: "Order 12",
    },
    config: {
      type: "upi",
      upiId: "shop@okaxis",
      name: "Chai Shop",
      amount: "49.50",
      note: "Order 12",
    },
  },
  paypal: {
    label: "PayPal",
    fields: { "PayPal.Me URL": "https://paypal.me/qrdx" },
    config: { type: "paypal", paypalUrl: "https://paypal.me/qrdx" },
  },
  "google-review": {
    label: "Google Review",
    fields: { "Google Place ID": "ChIJN1t_tDeuEmsRUsoyG83frY4" },
    config: { type: "google-review", placeId: "ChIJN1t_tDeuEmsRUsoyG83frY4" },
  },
  venmo: {
    label: "Venmo",
    fields: {
      "Venmo Username": "@qrdx",
      "Amount ($)": "5",
      Note: "Coffee & cake",
    },
    config: {
      type: "venmo",
      username: "@qrdx",
      amount: "5",
      note: "Coffee & cake",
    },
  },
  spotify: {
    label: "Spotify",
    fields: { "Spotify URI or URL": "spotify:track:4uLU6hMCjMI75M1A2tKUQC" },
    config: { type: "spotify", uri: "spotify:track:4uLU6hMCjMI75M1A2tKUQC" },
  },
  bitcoin: {
    label: "Bitcoin",
    fields: {
      "Bitcoin Address": "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq",
      "Amount (BTC)": "0.001",
      Label: "Luke Jr",
      Message: "Donation",
    },
    config: {
      type: "bitcoin",
      address: "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq",
      amount: "0.001",
      label: "Luke Jr",
      message: "Donation",
    },
  },
  ethereum: {
    label: "Ethereum",
    fields: {
      "Ethereum Address": "0x89205A3A3b2A69De6Dbf7f01ED13B2108B2c43e7",
      "Amount (ETH)": "0.5",
    },
    config: {
      type: "ethereum",
      address: "0x89205A3A3b2A69De6Dbf7f01ED13B2108B2c43e7",
      amount: "0.5",
    },
  },
  etsy: {
    label: "Etsy",
    fields: { "Etsy Shop URL": "https://www.etsy.com/shop/qrdx" },
    config: { type: "etsy", shopUrl: "https://www.etsy.com/shop/qrdx" },
  },
  dubsh: {
    label: "Dub",
    fields: { "Dub short link": "https://dub.sh/qrdx" },
    config: { type: "dubsh", shortUrl: "https://dub.sh/qrdx" },
  },
  attendance: {
    label: "Attendance",
    fields: { "Google Form URL": "https://forms.gle/abc123" },
    config: { type: "attendance", formUrl: "https://forms.gle/abc123" },
  },
  amazon: {
    label: "Amazon",
    fields: { "Amazon Product URL": "https://www.amazon.com/dp/B08N5WRWNW" },
    config: {
      type: "amazon",
      productUrl: "https://www.amazon.com/dp/B08N5WRWNW",
    },
  },
  flipkart: {
    label: "Flipkart",
    fields: { "Flipkart Product URL": "https://www.flipkart.com/p/itm123" },
    config: {
      type: "flipkart",
      productUrl: "https://www.flipkart.com/p/itm123",
    },
  },
  calcom: {
    label: "Cal.com",
    fields: { "Cal.com Booking URL": "https://cal.com/qrdx/30min" },
    config: { type: "calcom", bookingUrl: "https://cal.com/qrdx/30min" },
  },
  "google-drive": {
    label: "Google Drive",
    fields: { "Google Drive URL": "https://drive.google.com/file/d/abc/view" },
    config: {
      type: "google-drive",
      url: "https://drive.google.com/file/d/abc/view",
    },
  },
  // ── Content types added 2026-11-11 ──
  pix: {
    label: "Pix",
    fields: {
      "Pix key": "+55 11 91234 5678",
      "Receiver name": "Ana Lima",
      City: "São Paulo",
      "Amount (R$)": "10.50",
    },
    config: {
      type: "pix",
      pixKey: "+55 11 91234 5678",
      name: "Ana Lima",
      city: "São Paulo",
      amount: "10.50",
    },
  },
  sepa: {
    label: "SEPA transfer",
    fields: {
      "Beneficiary name": "Ana Lima",
      IBAN: "DE89 3704 0044 0532 0130 00",
      "Amount (€)": "12.30",
      "Payment reference": "Invoice 42",
    },
    config: {
      type: "sepa",
      name: "Ana Lima",
      iban: "DE89 3704 0044 0532 0130 00",
      amount: "12.30",
      remittance: "Invoice 42",
    },
  },
  paynow: {
    label: "PayNow",
    fields: {
      "Mobile number": "+65 9123 4567",
      "Amount (S$)": "8.50",
      Reference: "INV1",
    },
    config: {
      type: "paynow",
      proxyType: "mobile",
      proxy: "+65 9123 4567",
      amount: "8.50",
      editable: true,
      reference: "INV1",
    },
  },
  promptpay: {
    label: "PromptPay",
    fields: { "Mobile number": "081 234 5678", "Amount (฿)": "120" },
    config: {
      type: "promptpay",
      proxyType: "mobile",
      proxy: "081 234 5678",
      amount: "120",
    },
  },
  vietqr: {
    label: "VietQR",
    selects: { Bank: "ACB (ACB)" },
    fields: {
      "Account number": "257678859",
      "Amount (₫)": "10000",
      Message: "Chuyển tiền",
    },
    config: {
      type: "vietqr",
      bankBin: "970416",
      accountType: "account",
      accountNumber: "257678859",
      amount: "10000",
      message: "Chuyển tiền",
    },
  },
  cashapp: {
    label: "Cash App",
    fields: { $Cashtag: "$qrdx" },
    config: { type: "cashapp", username: "$qrdx" },
  },
  revolut: {
    label: "Revolut",
    fields: { "Revolut username": "@qrdx" },
    config: { type: "revolut", username: "@qrdx" },
  },
  telegram: {
    label: "Telegram",
    fields: { "Username, channel or group": "@qrdx_dev" },
    config: { type: "telegram", username: "@qrdx_dev" },
  },
  signal: {
    label: "Signal",
    fields: { "Phone number": "+1 415 555 0132" },
    config: { type: "signal", phoneNumber: "+1 415 555 0132" },
  },
  discord: {
    label: "Discord",
    fields: { "Invite link or code": "discord.gg/qrdx" },
    config: { type: "discord", invite: "discord.gg/qrdx" },
  },
  line: {
    label: "LINE",
    fields: { "LINE ID": "@qrdx" },
    config: { type: "line", username: "@qrdx" },
  },
  bluesky: {
    label: "Bluesky",
    fields: { Handle: "qrdx.dev" },
    config: { type: "bluesky", handle: "qrdx.dev" },
  },
  mastodon: {
    label: "Mastodon",
    fields: { Handle: "@qrdx@mastodon.social" },
    config: { type: "mastodon", handle: "@qrdx@mastodon.social" },
  },
  twitch: {
    label: "Twitch",
    fields: { "Twitch username": "qrdxdev" },
    config: { type: "twitch", username: "qrdxdev" },
  },
  soundcloud: {
    label: "SoundCloud",
    fields: { "Profile name or link": "qrdx" },
    config: { type: "soundcloud", username: "qrdx" },
  },
  zoom: {
    label: "Zoom",
    fields: { "Meeting ID or invite link": "123 4567 8901" },
    config: { type: "zoom", meeting: "123 4567 8901" },
  },
  "google-meet": {
    label: "Google Meet",
    fields: { "Meeting code or link": "abc-defg-hij" },
    config: { type: "google-meet", meeting: "abc-defg-hij" },
  },
  waze: {
    label: "Waze",
    fields: { "Address or coordinates": "48.8584, 2.2945" },
    config: { type: "waze", location: "48.8584, 2.2945", navigate: true },
  },
  litecoin: {
    label: "Litecoin",
    fields: {
      "Wallet address": "ltc1qg82gu5m5c5szdx4rgrqx0ymcx8jvjf0v3qyp5c",
      "Amount (LTC)": "0.5",
    },
    config: {
      type: "litecoin",
      address: "ltc1qg82gu5m5c5szdx4rgrqx0ymcx8jvjf0v3qyp5c",
      amount: "0.5",
    },
  },
  dogecoin: {
    label: "Dogecoin",
    fields: {
      "Wallet address": "DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L",
      "Amount (DOGE)": "42",
    },
    config: {
      type: "dogecoin",
      address: "DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L",
      amount: "42",
    },
  },
  bitcoincash: {
    label: "Bitcoin Cash",
    fields: { "Wallet address": "qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a" },
    config: {
      type: "bitcoincash",
      address: "qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a",
    },
  },
  solana: {
    label: "Solana",
    // The Coin select (SOL, USDC, USDT) stays on SOL, so the amount is in SOL
    fields: {
      "Wallet address": "mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN",
      Amount: "1",
    },
    config: {
      type: "solana",
      address: "mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN",
      amount: "1",
    },
  },
  monero: {
    label: "Monero",
    fields: {
      "Wallet address":
        "44AFFq5kSiGBoZ4NMDwYtN18obc8AemS33DBLWs3H7otXft3XjrpDtQGv7SqSsaBYBb98uNbr2VBBEt7f2wfn3RVGQBEP3A",
    },
    config: {
      type: "monero",
      address:
        "44AFFq5kSiGBoZ4NMDwYtN18obc8AemS33DBLWs3H7otXft3XjrpDtQGv7SqSsaBYBb98uNbr2VBBEt7f2wfn3RVGQBEP3A",
    },
  },

  // ── Payments (added 2026-11-22) ──
  mecard: {
    label: "MeCard",
    fields: {
      "First name": "Alex",
      "Last name": "Morgan",
      Phone: "+1 202 555 0142",
      Email: "alex@example.com",
    },
    config: {
      type: "mecard",
      firstName: "Alex",
      lastName: "Morgan",
      phone: "+1 202 555 0142",
      email: "alex@example.com",
    },
  },
  // Opening this form puts the QR-bill style on the design (Swiss cross logo,
  // error correction M, black on white, clear border) and it stays for the
  // types after it. The cross is 7/46 of the symbol, so they still decode,
  // but reset the design afterwards if a later check depends on it.
  "swiss-qr-bill": {
    label: "Swiss QR-bill",
    fields: {
      "IBAN or QR-IBAN": "CH93 0076 2011 6238 5295 7",
      Name: "Robert Schneider AG",
      Postcode: "8001",
      Town: "Zurich",
      Message: "Invoice 2026-114",
    },
    config: {
      type: "swiss-qr-bill",
      iban: "CH93 0076 2011 6238 5295 7",
      name: "Robert Schneider AG",
      postalCode: "8001",
      town: "Zurich",
      country: "CH",
      currency: "CHF",
      message: "Invoice 2026-114",
    },
  },
  "czech-spd": {
    label: "QR Platba",
    fields: {
      Account: "19-2000145399/0800",
      "Amount (Kč)": "480.50",
      Message: "Platba za fakturu 2026114",
    },
    config: {
      type: "czech-spd",
      account: "19-2000145399/0800",
      amount: "480.50",
      message: "Platba za fakturu 2026114",
    },
  },
  swish: {
    label: "Swish",
    fields: {
      "Swish number": "070 123 45 67",
      "Amount (kr)": "120",
      Message: "Fika for two",
    },
    config: {
      type: "swish",
      payee: "070 123 45 67",
      amount: "120",
      message: "Fika for two",
    },
  },
  // No amount on purpose: with one the form needs "Expires" (a date input)
  // and tag 99 carries the creation minute, so the payload would move.
  khqr: {
    label: "KHQR",
    fields: { "Bakong account ID": "qrdx@bkrt", Name: "QRdx Shop" },
    config: {
      type: "khqr",
      bakongId: "qrdx@bkrt",
      name: "QRdx Shop",
      currency: "KHR",
    },
  },
  // The field is a textarea. A Lightning Address becomes a static LNURL, so
  // the code is the same every time (an invoice would be too, but expires).
  lightning: {
    label: "Lightning",
    fields: { "Invoice, LNURL or Lightning Address": "pay@qrdx.dev" },
    config: { type: "lightning", request: "pay@qrdx.dev" },
  },
  xrp: {
    label: "XRP",
    fields: { "Wallet address": "rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe" },
    config: { type: "xrp", address: "rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe" },
  },
  cardano: {
    label: "Cardano",
    fields: {
      "Wallet address":
        "addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x",
      "Amount (ADA)": "25",
    },
    config: {
      type: "cardano",
      address:
        "addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x",
      amount: "25",
    },
  },
  tron: {
    label: "Tron",
    fields: { "Wallet address": "TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7" },
    config: { type: "tron", address: "TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7" },
  },
  ton: {
    label: "TON",
    fields: {
      "Wallet address": "EQDtFpEwcFAEcRe5mLVh2N6C0x-_hJEM7W61_JLnSF74p4q2",
      Amount: "1.5",
      Comment: "Order 12",
    },
    config: {
      type: "ton",
      address: "EQDtFpEwcFAEcRe5mLVh2N6C0x-_hJEM7W61_JLnSF74p4q2",
      token: "TON",
      amount: "1.5",
      message: "Order 12",
    },
  },
  stellar: {
    label: "Stellar",
    fields: {
      "Wallet address":
        "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ",
      Amount: "10",
      Memo: "Order 12",
    },
    config: {
      type: "stellar",
      address: "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ",
      token: "XLM",
      amount: "10",
      memo: "Order 12",
    },
  },

  // ── Messaging and calls (added 2026-11-22) ──
  messenger: {
    label: "Messenger",
    fields: { "Facebook username or m.me link": "qrdxdev" },
    config: { type: "messenger", username: "qrdxdev" },
  },
  // The "Open" select starts on "A chat with a business", which shows these
  // two fields; the invite-link field is in the other mode.
  viber: {
    label: "Viber",
    fields: {
      "Viber Business number": "+1 202 555 0142",
      "Message (optional)": "Hi there",
    },
    config: {
      type: "viber",
      phoneNumber: "+1 202 555 0142",
      message: "Hi there",
    },
  },
  kakaotalk: {
    label: "KakaoTalk",
    fields: { "Open chat or channel link": "https://open.kakao.com/o/gAbCdEf" },
    config: { type: "kakaotalk", url: "https://open.kakao.com/o/gAbCdEf" },
  },
  zalo: {
    label: "Zalo",
    fields: { "Official Account ID or link": "https://zalo.me/qrdx" },
    config: { type: "zalo", url: "https://zalo.me/qrdx" },
  },
  // "Open" starts on "A call to a number or email"; "Audio call only" stays off.
  facetime: {
    label: "FaceTime",
    fields: { "Phone number or email": "+1 202 555 0142" },
    config: { type: "facetime", contact: "+1 202 555 0142" },
  },
  // "Open" starts on "A meeting", which shows only the link field.
  "microsoft-teams": {
    label: "Microsoft Teams",
    fields: {
      "Meeting link": "https://teams.microsoft.com/meet/9876543210?p=AbCdEf",
    },
    config: {
      type: "microsoft-teams",
      url: "https://teams.microsoft.com/meet/9876543210?p=AbCdEf",
    },
  },
  webex: {
    label: "Webex",
    fields: { "Meeting link": "https://qrdx.webex.com/meet/qrdx" },
    config: { type: "webex", url: "https://qrdx.webex.com/meet/qrdx" },
  },
  calendly: {
    label: "Calendly",
    fields: { "Calendly name or link": "qrdx/30min" },
    config: { type: "calendly", username: "qrdx/30min" },
  },
  "google-classroom": {
    label: "Google Classroom",
    fields: {
      "Class invite link": "https://classroom.google.com/c/NzA4MzQ1NjE2",
    },
    config: {
      type: "google-classroom",
      url: "https://classroom.google.com/c/NzA4MzQ1NjE2",
    },
  },

  // ── Social and creators (added 2026-11-22) ──
  vk: {
    label: "VK",
    fields: { "Profile, page or group link": "https://vk.com/qrdx" },
    config: { type: "vk", url: "https://vk.com/qrdx" },
  },
  weibo: {
    label: "Weibo",
    fields: { "Profile link": "https://weibo.com/u/1234567890" },
    config: { type: "weibo", url: "https://weibo.com/u/1234567890" },
  },
  tumblr: {
    label: "Tumblr",
    fields: { "Blog name or link": "qrdx" },
    config: { type: "tumblr", username: "qrdx" },
  },
  medium: {
    label: "Medium",
    fields: { "Username or link": "@qrdx" },
    config: { type: "medium", username: "@qrdx" },
  },
  substack: {
    label: "Substack",
    fields: { "Publication name or link": "qrdx" },
    config: { type: "substack", username: "qrdx" },
  },
  github: {
    label: "GitHub",
    fields: { "Username, repository or link": "qrdxinc/qrdx" },
    config: { type: "github", username: "qrdxinc/qrdx" },
  },
  behance: {
    label: "Behance",
    fields: { "Username or link": "qrdx" },
    config: { type: "behance", username: "qrdx" },
  },
  dribbble: {
    label: "Dribbble",
    fields: { "Username or link": "qrdx" },
    config: { type: "dribbble", username: "qrdx" },
  },
  linktree: {
    label: "Linktree",
    fields: { "Linktree username or link": "qrdx" },
    config: { type: "linktree", username: "qrdx" },
  },
  patreon: {
    label: "Patreon",
    fields: { "Page name or link": "qrdx" },
    config: { type: "patreon", username: "qrdx" },
  },
  kofi: {
    label: "Ko-fi",
    fields: { "Page name or link": "qrdx" },
    config: { type: "kofi", username: "qrdx" },
  },
  buymeacoffee: {
    label: "Buy Me a Coffee",
    fields: { "Page name or link": "qrdx" },
    config: { type: "buymeacoffee", username: "qrdx" },
  },

  // ── Music and podcasts (added 2026-11-22) ──
  "apple-music": {
    label: "Apple Music",
    fields: {
      "Apple Music link": "https://music.apple.com/us/album/1440857781",
    },
    config: {
      type: "apple-music",
      url: "https://music.apple.com/us/album/1440857781",
    },
  },
  "youtube-music": {
    label: "YouTube Music",
    fields: {
      "YouTube Music link": "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
    },
    config: {
      type: "youtube-music",
      url: "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
    },
  },
  "apple-podcasts": {
    label: "Apple Podcasts",
    fields: {
      "Show or episode link":
        "https://podcasts.apple.com/us/podcast/id1234567890",
    },
    config: {
      type: "apple-podcasts",
      url: "https://podcasts.apple.com/us/podcast/id1234567890",
    },
  },
  "amazon-music": {
    label: "Amazon Music",
    fields: {
      "Amazon Music link": "https://music.amazon.com/albums/B0ABCDEFG",
    },
    config: {
      type: "amazon-music",
      url: "https://music.amazon.com/albums/B0ABCDEFG",
    },
  },
  deezer: {
    label: "Deezer",
    fields: { "Deezer link": "https://www.deezer.com/track/3135556" },
    config: { type: "deezer", url: "https://www.deezer.com/track/3135556" },
  },
  tidal: {
    label: "TIDAL",
    fields: { "TIDAL link": "https://tidal.com/browse/track/12345678" },
    config: { type: "tidal", url: "https://tidal.com/browse/track/12345678" },
  },
  bandcamp: {
    label: "Bandcamp",
    fields: { "Bandcamp name or link": "qrdx" },
    config: { type: "bandcamp", username: "qrdx" },
  },

  // ── Documents and forms (added 2026-11-22) ──
  "google-docs": {
    label: "Google Docs",
    fields: {
      "Document link":
        "https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit",
    },
    config: {
      type: "google-docs",
      url: "https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit",
    },
  },
  "google-sheets": {
    label: "Google Sheets",
    fields: {
      "Spreadsheet link":
        "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOp/edit",
    },
    config: {
      type: "google-sheets",
      url: "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOp/edit",
    },
  },
  "google-slides": {
    label: "Google Slides",
    fields: {
      "Presentation link":
        "https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOp/edit",
    },
    config: {
      type: "google-slides",
      url: "https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOp/edit",
    },
  },
  "google-forms": {
    label: "Google Forms",
    fields: { "Form link": "https://forms.gle/AbCdEf123" },
    config: { type: "google-forms", url: "https://forms.gle/AbCdEf123" },
  },
  "microsoft-forms": {
    label: "Microsoft Forms",
    fields: { "Form link": "https://forms.office.com/r/AbCdEf1234" },
    config: {
      type: "microsoft-forms",
      url: "https://forms.office.com/r/AbCdEf1234",
    },
  },
  notion: {
    label: "Notion",
    fields: {
      "Public page link": "https://qrdx.notion.site/Launch-notes-1a2b3c",
    },
    config: {
      type: "notion",
      url: "https://qrdx.notion.site/Launch-notes-1a2b3c",
    },
  },
  canva: {
    label: "Canva",
    fields: { "Design link": "https://www.canva.com/design/DAFabc123/view" },
    config: {
      type: "canva",
      url: "https://www.canva.com/design/DAFabc123/view",
    },
  },

  // ── App stores, reviews and stays (added 2026-11-22) ──
  // "Open the review form" stays off, so the link is kept as pasted.
  "app-store": {
    label: "App Store",
    fields: {
      "App Store link or app ID":
        "https://apps.apple.com/us/app/qrdx/id1234567890",
    },
    config: {
      type: "app-store",
      app: "https://apps.apple.com/us/app/qrdx/id1234567890",
    },
  },
  "google-play": {
    label: "Google Play",
    fields: { "Google Play link or package name": "com.qrdx.app" },
    config: { type: "google-play", app: "com.qrdx.app" },
  },
  tripadvisor: {
    label: "Tripadvisor",
    fields: {
      "Listing link":
        "https://www.tripadvisor.com/Hotel_Review-g187147-d188729.html",
    },
    config: {
      type: "tripadvisor",
      url: "https://www.tripadvisor.com/Hotel_Review-g187147-d188729.html",
    },
  },
  // "Open the review form" starts on, so the form stores writeReview: true
  // and the code opens trustpilot.com/evaluate/….
  trustpilot: {
    label: "Trustpilot",
    fields: { "Your website": "qrdx.dev" },
    config: { type: "trustpilot", website: "qrdx.dev", writeReview: true },
  },
  yelp: {
    label: "Yelp",
    fields: {
      "Business page link": "https://www.yelp.com/biz/qrdx-cafe-san-francisco",
    },
    config: {
      type: "yelp",
      url: "https://www.yelp.com/biz/qrdx-cafe-san-francisco",
    },
  },
  airbnb: {
    label: "Airbnb",
    fields: { "Listing link": "https://www.airbnb.com/rooms/12345678" },
    config: { type: "airbnb", url: "https://www.airbnb.com/rooms/12345678" },
  },
  "booking-com": {
    label: "Booking.com",
    fields: {
      "Property link": "https://www.booking.com/hotel/ch/qrdx-zurich.html",
    },
    config: {
      type: "booking-com",
      url: "https://www.booking.com/hotel/ch/qrdx-zurich.html",
    },
  },

  // ── Calendar event (added 2026-11-25) ──
  // CHECK: "Start date" is an <input type="date">. fill() types with
  // Input.insertText, which Chrome's date field doesn't take, so the runner
  // needs another way in for date/time kinds: __e2e.setValue(el, "2026-12-07")
  // (React sees the input event), or key events for the digits ("12072026"
  // in an en-US Chrome). The switch is toggled after the fields, which makes
  // the form valid only at the end: all-day needs no "Start time" (a time
  // input) and no time zone. The form still stores this device's zone in
  // timeZone; the all-day encoder ignores it, so it's left out here.
  "calendar-event": {
    label: "Calendar event",
    fields: {
      "Event name": "Launch party",
      "Start date": "2026-12-07",
      Location: "Hall 3",
    },
    switches: ["All-day event"],
    config: {
      type: "calendar-event",
      title: "Launch party",
      allDay: true,
      startDate: "2026-12-07",
      location: "Hall 3",
    },
  },
};

/** What the playground should put in the code for a URL typed into the URL form. */
function expectedPayload(config: QRContentConfig): string {
  return encodeQRContent(config);
}

// ── Page helpers ────────────────────────────────────────────────────────────

type Page = Awaited<ReturnType<typeof launch>>;

async function install(page: Page) {
  await page.evaluate(`() => ${PAGE_HELPERS}`);
}

async function openPlayground(page: Page) {
  await page.goto(`${BASE_URL}/playground`, { wait: 3000 });
  await install(page);
  await page.waitFor(
    `() => !!(window.__e2e && __e2e.byRole("tab", "content"))`,
    { timeout: 30_000 },
  );
  // Cookie banner: decline, so nothing else loads.
  await page.evaluate(
    `() => { const b = __e2e.byRole("button", "reject all", { exact: true }); if (b) __e2e.click(b); return true; }`,
  );
  await sleep(300);
}

/** RGBA pixels of the live preview SVG, rendered by Chrome at `size` px wide. */
async function previewPixels(
  page: Page,
  size = 640,
): Promise<{ data: Uint8ClampedArray; width: number; height: number } | null> {
  const result = (await page.evaluate(
    `async (size) => {
    const svgs = [...document.querySelectorAll("main svg, svg")].filter((s) => {
      if (s.parentElement && s.parentElement.closest("svg")) return false;
      const r = s.getBoundingClientRect();
      return r.width >= 160 && r.height >= 160 && __e2e.visible(s);
    });
    if (!svgs.length) return null;
    const svg = svgs.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
    const box = svg.getBoundingClientRect();
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(box.width));
    clone.setAttribute("height", String(box.height));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
    const scale = size / Math.max(box.width, box.height);
    const pad = Math.round(size / 12);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(box.width * scale) + 2 * pad;
    canvas.height = Math.round(box.height * scale) + 2 * pad;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, pad, pad, canvas.width - 2 * pad, canvas.height - 2 * pad);
    URL.revokeObjectURL(url);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let binary = "";
    for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000));
    return { width: canvas.width, height: canvas.height, b64: btoa(binary) };
  }`,
    size,
  )) as { width: number; height: number; b64: string } | null;
  if (!result) return null;
  return {
    width: result.width,
    height: result.height,
    data: new Uint8ClampedArray(Buffer.from(result.b64, "base64")),
  };
}

/**
 * Reads the preview like a phone does: Chrome renders it so each module is
 * about 6 or 9 px, then the camera model (contrast loss + ¼-module blur, as in
 * scan-score) is applied before jsQR. The module count is estimated from the
 * expected payload at the playground's default level (Q).
 */
async function readPreview(
  page: Page,
  expected: string,
): Promise<string | null> {
  let modules = 33;
  try {
    modules = qrcodegen.QrCode.encodeText(
      expected,
      qrcodegen.QrCode.Ecc.QUARTILE,
    ).size;
  } catch {}
  let last: string | null = null;
  // Templates draw the code at about half the artwork's width, hence 2× sizes.
  for (const [width, modulePx] of [
    [6, 6],
    [9, 9],
    [12, 6],
    [18, 9],
  ] as const) {
    const pixels = await previewPixels(page, modules * width).catch(() => null);
    last = pixels ? decodeQR(simulateCamera(pixels, modulePx)) : null;
    if (last === expected) return last;
  }
  return last;
}

/**
 * Decodes an exported image as a phone would see it: the camera model at the
 * image's own module size (estimated from the payload at level Q).
 */
function decodeLikePhone(
  image: { data: Uint8ClampedArray; width: number; height: number },
  expected: string,
): string | null {
  let modules = 33;
  try {
    modules = qrcodegen.QrCode.encodeText(
      expected,
      qrcodegen.QrCode.Ecc.QUARTILE,
    ).size;
  } catch {}
  return decodeQR(simulateCamera(image, image.width / (modules + 2)));
}

/** Polls the preview until it decodes to `expected`; returns the last decode. */
async function waitForDecode(
  page: Page,
  expected: string,
  timeout = 12_000,
): Promise<string | null> {
  const started = Date.now();
  let last: string | null = null;
  while (Date.now() - started < timeout) {
    last = await readPreview(page, expected);
    if (last === expected) return last;
    await sleep(400);
  }
  if (process.env.E2E_SHOTS) await screenshot(page, `fail-${Date.now()}`);
  return last;
}

async function screenshot(page: Page, name: string) {
  const { data } = (await page.cdp.send("Page.captureScreenshot", {
    format: "png",
  })) as { data: string };
  const file = join(process.env.E2E_SHOTS as string, `${name}.png`);
  writeFileSync(file, Buffer.from(data, "base64"));
  console.log(`    screenshot: ${file}`);
}

async function clickByRole(
  page: Page,
  role: string,
  name: string,
  exact = false,
) {
  const ok = await page.evaluate(
    `(role, name, exact) => { const el = __e2e.byRole(role, name, { exact }); if (!el) return false; __e2e.click(el); return true; }`,
    role,
    name,
    exact,
  );
  if (!ok) throw new Error(`No ${role} named "${name}"`);
}

async function pressEscape(page: Page) {
  await page.cdp.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
  });
  await page.cdp.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
  });
  await sleep(400);
}

/** The Design step's group each design pane opens (components/playground/steps.ts). */
const PANE_GROUPS: Record<string, string> = {
  dots: "dots-eyes",
  eyes: "dots-eyes",
  colors: "colors",
  logo: "logo",
  frame: "frame",
  effects: "effects",
  art: "art",
};

/**
 * Opens a pane: its step on the panel's step tabs (Content, Design,
 * Download), then for a design pane the group that holds it (opened in
 * place). The old Design tab is the Design step; "design" opens Dots and
 * eyes, where its first groups are; "export" is the Download step; "ai"
 * opens Generate from the Design step; "style" is the Design step's styles.
 */
async function openTab(page: Page, name: string) {
  const pane = name === "design" ? "dots" : name;
  const step =
    pane === "content" ? "content" : pane === "export" ? "download" : "design";
  await page.evaluate(
    `(step) => { const tab = document.querySelector('[role="tab"][data-step="' + step + '"]'); if (tab && tab.getAttribute("aria-selected") !== "true") __e2e.click(tab); return true; }`,
    step,
  );
  await sleep(400);
  if (pane === "ai") {
    await clickByRole(page, "button", "describe a look");
  } else if (pane === "style") {
    // Close any open group: the styles are what's left
    await page.evaluate(
      `() => { const open = document.querySelector('.qx-pg-g[data-open] .qx-pg-g-hd'); if (open) __e2e.click(open); return true; }`,
    );
  } else if (PANE_GROUPS[pane]) {
    await page.evaluate(
      `(group) => { const head = document.querySelector('.qx-pg-g[data-group="' + group + '"] .qx-pg-g-hd'); if (head && head.getAttribute("aria-expanded") !== "true") __e2e.click(head); return true; }`,
      PANE_GROUPS[pane],
    );
  }
  await sleep(500);
}

/** Opens the QR type picker and chooses the type whose label starts with `label`. */
async function chooseType(page: Page, label: string) {
  await openTab(page, "content");
  // "More types" after the type tiles opens the full picker
  await page.waitFor(
    `() => !!__e2e.all("button").find((b) => __e2e.name(b) === "more types")`,
  );
  await page.evaluate(
    `() => { const more = __e2e.all("button").find((b) => __e2e.name(b) === "more types"); __e2e.click(more); return true; }`,
  );
  await page.waitFor(
    `() => !!__e2e.all("dialog").find((d) => /choose a qr code type/i.test(d.textContent))`,
  );
  const picked = await page.evaluate(
    `(label) => {
      const dialog = __e2e.all("dialog").find((d) => /choose a qr code type/i.test(d.textContent));
      const target = __e2e.norm(label);
      const button = __e2e.all("button", dialog).find((b) => __e2e.name(b).startsWith(target) && !__e2e.name(b).startsWith(target + " "));
      if (!button) return false;
      __e2e.click(button);
      return true;
    }`,
    label,
  );
  if (!picked) throw new Error(`Type "${label}" not in the picker`);
  await sleep(700);
}

/** Types `value` into the field labelled `label`, one character at a time. */
async function fill(page: Page, label: string, value: string) {
  const ok = await page.evaluate(
    `(label) => { const el = __e2e.byLabel(label); if (!el) return false; el.scrollIntoView({ block: "center" }); el.focus(); el.select?.(); return document.activeElement === el; }`,
    label,
  );
  if (!ok) throw new Error(`No field labelled "${label}"`);
  // A date or time field takes its value whole: typing doesn't reach it.
  const whole = await page.evaluate(
    `(value) => { const el = document.activeElement; if (!(el instanceof HTMLInputElement) || !["date", "time", "datetime-local"].includes(el.type)) return false; __e2e.setValue(el, value); el.blur(); return true; }`,
    value,
  );
  if (whole) {
    await sleep(150);
    return;
  }
  // Clear, then type like a user (each character is its own input event).
  await page.cdp.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Backspace",
    code: "Backspace",
    windowsVirtualKeyCode: 8,
  });
  await page.cdp.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Backspace",
    code: "Backspace",
    windowsVirtualKeyCode: 8,
  });
  for (const char of value) {
    if (char === "\n") {
      await page.cdp.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Enter",
        code: "Enter",
        windowsVirtualKeyCode: 13,
        text: "\r",
      });
      await page.cdp.send("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "Enter",
        code: "Enter",
        windowsVirtualKeyCode: 13,
      });
    } else {
      await page.cdp.send("Input.insertText", { text: char });
    }
    await sleep(15);
  }
  await page.evaluate(`() => { document.activeElement?.blur(); return true; }`);
  await sleep(150);
}

/** The error boundary's message, when the page has crashed. */
async function crashed(page: Page): Promise<boolean> {
  return (await page
    .evaluate(
      `() => /something went wrong/i.test(document.body.innerText) && !__e2e.byRole("tab", "content")`,
    )
    .catch(() => true)) as boolean;
}

function firstError(page: Page): string {
  const error = page.consoleErrors.find((e) => !/hydrat/i.test(e)) ?? "";
  return /Error: [^\n]*/.exec(error)?.[0]?.slice(0, 160) ?? error.slice(0, 160);
}

/** A real mouse click at an element's center (Radix selects ignore synthetic ones). */
async function mouseClick(page: Page, finder: string, arg: string) {
  const point = (await page.evaluate(
    `(arg) => { const el = (${finder})(arg); if (!el) return null; el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }`,
    arg,
  )) as { x: number; y: number } | null;
  if (!point) return false;
  for (const type of ["mousePressed", "mouseReleased"] as const) {
    await page.cdp.send("Input.dispatchMouseEvent", {
      type,
      x: point.x,
      y: point.y,
      button: "left",
      clickCount: 1,
    });
  }
  return true;
}

/** Opens the select labelled `label` and picks the option named `option`. */
async function choose(page: Page, label: string, option: string) {
  if (!(await mouseClick(page, "(label) => __e2e.byLabel(label)", label))) {
    throw new Error(`No select labelled "${label}"`);
  }
  await sleep(400);
  const picked = await mouseClick(
    page,
    `(option) => __e2e.all("option").find((x) => __e2e.name(x) === __e2e.norm(option))`,
    option,
  );
  if (!picked) throw new Error(`No option "${option}" in "${label}"`);
  await sleep(400);
}

async function toggle(page: Page, label: string) {
  const ok = await page.evaluate(
    `(label) => { const el = __e2e.byLabel(label); if (!el) return false; __e2e.click(el); return true; }`,
    label,
  );
  if (!ok) throw new Error(`No switch labelled "${label}"`);
  await sleep(200);
}

// ── Suites ──────────────────────────────────────────────────────────────────

async function testContentTypes(page: Page) {
  const types = CONTENT_TYPES_METADATA.map((meta) => meta.type).filter(
    (type) => !ONLY || ONLY.includes(type),
  );
  for (const type of types) {
    const testCase = TYPE_CASES[type];
    if (!testCase) {
      record("types", type, false, "no e2e case for this type");
      continue;
    }
    try {
      await chooseType(page, testCase.label);
      for (const [label, option] of Object.entries(testCase.selects ?? {})) {
        await choose(page, label, option);
      }
      for (const [label, value] of Object.entries(testCase.fields)) {
        await fill(page, label, value);
      }
      for (const label of testCase.switches ?? []) await toggle(page, label);
      if (await crashed(page))
        throw new Error(`page crashed: ${firstError(page)}`);
      const expected = expectedPayload(testCase.config);
      const decoded = await waitForDecode(page, expected);
      record(
        "types",
        type,
        decoded === expected,
        decoded === expected
          ? undefined
          : `decoded ${JSON.stringify(decoded)}, expected ${JSON.stringify(expected)}`,
      );
    } catch (error) {
      record(
        "types",
        type,
        false,
        String(error instanceof Error ? error.message : error),
      );
    }
    if (await crashed(page)) {
      page.consoleErrors.length = 0;
      await openPlayground(page);
    }
  }
}

const URL_VALUE = "https://qrdx.dev/q/Ab3dE9x";

/** URL content in the default style, so earlier suites don't leak a preset. */
async function setUrlContent(page: Page, { resetStyle = true } = {}) {
  await chooseType(page, "URL");
  await fill(page, "Website address", URL_VALUE);
  if (resetStyle) {
    // The Design step's first style tile is the default look
    await openTab(page, "style");
    await page.evaluate(
      `() => { const o = __e2e.all("button").find((b) => __e2e.name(b) === "apply the default style"); if (o && o.getAttribute("aria-pressed") !== "true") __e2e.click(o); return true; }`,
    );
    await sleep(500);
  }
  await waitForDecode(page, URL_VALUE);
}

async function pressedIn(page: Page, group: string): Promise<string | null> {
  return (await page.evaluate(
    `(group) => {
      const box = [...document.querySelectorAll('[role=group],[role=radiogroup],[aria-label]')].find((el) => __e2e.norm(el.getAttribute("aria-label")) === __e2e.norm(group));
      const on = box && [...box.querySelectorAll('[aria-pressed="true"]')].find(__e2e.visible);
      return on ? __e2e.name(on) : null;
    }`,
    group,
  )) as string | null;
}

async function optionsIn(page: Page, group: string): Promise<string[]> {
  return (await page.evaluate(
    `(group) => {
      const box = [...document.querySelectorAll('[role=group],[role=radiogroup],[aria-label]')].find((el) => __e2e.norm(el.getAttribute("aria-label")) === __e2e.norm(group));
      return box ? [...box.querySelectorAll('[aria-pressed]')].map((b) => __e2e.name(b)) : [];
    }`,
    group,
  )) as string[];
}

/** The groups on screen, for a failure's detail: "panel: a, b | page: c". */
async function visibleGroups(page: Page): Promise<string> {
  return (await page.evaluate(
    `() => {
      const labels = (root) => [...root.querySelectorAll('[role=group],[role=radiogroup],fieldset[aria-label]')].filter((el) => __e2e.visible(el)).map((el) => el.getAttribute("aria-label")).filter(Boolean);
      const panels = [...document.querySelectorAll('[role=dialog]')].map((d) => labels(d).join(", "));
      return "panels: [" + panels.join(" / ") + "] page: " + labels(document).join(", ");
    }`,
  )) as string;
}

async function pick(page: Page, group: string, option: string) {
  const ok = await page.evaluate(
    `(group, option) => {
      const box = [...document.querySelectorAll('[role=group],[role=radiogroup],[aria-label]')].find((el) => __e2e.norm(el.getAttribute("aria-label")) === __e2e.norm(group));
      const button = box && [...box.querySelectorAll('[aria-pressed]')].find((b) => __e2e.name(b) === option);
      if (!button) return false;
      __e2e.click(button);
      return true;
    }`,
    group,
    option,
  );
  if (!ok) throw new Error(`No option "${option}" in "${group}"`);
  await sleep(250);
}

const DESIGN_GROUPS = [
  "Dot shape",
  "Eye style",
  "Outer eye shape",
  "Inner eye shape",
  "Classic frames",
  "Error correction",
];

// Each design pane shows a few common shapes per group; the full list (the
// group's aria-label) appears after opening its pane, then "More …" (and,
// for the separate eye shapes, "Customize outer and center"). "More" opens
// the catalog beside the panel; see testSidePanels. The Frame pane shows its
// whole library at once; its Classic chip narrows it to the built-in frames
// and templates, so every one of their tiles mounts.
const GROUP_OPENERS: Record<
  string,
  { section: string; buttons: string[]; chip?: string }
> = {
  "Dot shape": { section: "dots", buttons: ["more dot shapes"] },
  "Eye style": { section: "eyes", buttons: ["more eye styles"] },
  "Outer eye shape": {
    section: "eyes",
    buttons: ["customize outer and center", "more outer shapes"],
  },
  "Inner eye shape": {
    section: "eyes",
    buttons: ["customize outer and center", "more center shapes"],
  },
  "Classic frames": { section: "frame", buttons: [], chip: "classic" },
  "Error correction": { section: "export", buttons: [] },
};

async function revealGroup(page: Page, group: string) {
  const opener = GROUP_OPENERS[group];
  if (!opener) return;
  // The section's step and group (Dots and eyes, Frame and label, Download)
  await openTab(page, opener.section);
  for (const label of opener.buttons) {
    await page.evaluate(
      `(label) => { const b = [...document.querySelectorAll('button[aria-expanded="false"]')].find((el) => __e2e.name(el).startsWith(label)); if (b) __e2e.click(b); return true; }`,
      label,
    );
    await sleep(300);
  }
  if (opener.chip) {
    await page.evaluate(
      `(chip) => { const b = [...document.querySelectorAll('[role=toolbar] button[aria-pressed="false"]')].find((el) => __e2e.name(el).startsWith(chip)); if (b) __e2e.click(b); return true; }`,
      opener.chip,
    );
    await sleep(300);
  }
}

async function testDesignPickers(page: Page) {
  await setUrlContent(page);
  await openTab(page, "design");
  for (const group of DESIGN_GROUPS) {
    await revealGroup(page, group);
    const options = await optionsIn(page, group);
    if (options.length === 0) {
      record(
        "design",
        group,
        false,
        `group not found in the Design tab (${await visibleGroups(page)})`,
      );
      continue;
    }
    const original = await pressedIn(page, group);
    for (const option of options) {
      try {
        await pick(page, group, option);
        const decoded = await waitForDecode(page, URL_VALUE, 8000);
        record(
          "design",
          `${group}: ${option}`,
          decoded === URL_VALUE,
          decoded === URL_VALUE
            ? undefined
            : `decoded ${JSON.stringify(decoded)}`,
        );
      } catch (error) {
        record(
          "design",
          `${group}: ${option}`,
          false,
          String(error instanceof Error ? error.message : error),
        );
      }
    }
    if (original) await pick(page, group, original).catch(() => undefined);
  }
}

async function testUndoRedo(page: Page) {
  await openTab(page, "design");
  await revealGroup(page, "Dot shape");
  const before = await pressedIn(page, "Dot shape");
  const target = (await optionsIn(page, "Dot shape")).find(
    (option) => option !== before,
  );
  if (!(before && target)) {
    record("history", "undo/redo", false, "Dot shape group not found");
    return;
  }
  await pick(page, "Dot shape", target);
  // Clicking Undo is a click outside the catalog panel, which closes it;
  // the row of common shapes always shows the current one.
  const changed = await pressedIn(page, "Common dot shapes");
  await clickByRole(page, "button", "undo", true);
  await sleep(500);
  const undone = await pressedIn(page, "Common dot shapes");
  await clickByRole(page, "button", "redo", true);
  await sleep(500);
  const redone = await pressedIn(page, "Common dot shapes");
  record(
    "history",
    "undo restores the previous dot shape",
    changed === target && undone === before,
    `${before} → ${changed} → undo ${undone}`,
  );
  record("history", "redo re-applies it", redone === target, `redo ${redone}`);
  await pick(page, "Common dot shapes", before).catch(() => undefined);
}

async function pressKey(page: Page, key: string, keyCode: number) {
  await page.cdp.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key,
    code: key,
    windowsVirtualKeyCode: keyCode,
    ...(key === "Enter" && { text: "\r" }),
  });
  await page.cdp.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key,
    code: key,
    windowsVirtualKeyCode: keyCode,
  });
  await sleep(250);
}

/** The open side panel (popover or sheet) holding `group`, measured. */
const SIDE_PANEL_STATE = `(group, opener) => {
  const grid = [...document.querySelectorAll("fieldset[aria-label]")].find((el) => __e2e.visible(el) && __e2e.norm(el.getAttribute("aria-label")) === __e2e.norm(group));
  const panel = grid && grid.closest('[role="dialog"]');
  const trigger = [...document.querySelectorAll("button")].find((el) => __e2e.visible(el) && __e2e.name(el).startsWith(opener));
  const active = document.activeElement;
  if (!panel) return { open: false, focus: active ? __e2e.name(active) : null };
  const box = panel.getBoundingClientRect();
  const design = trigger && trigger.closest("section");
  const edge = design ? design.getBoundingClientRect().right : 0;
  let scroller = grid.parentElement;
  while (scroller && scroller !== panel && getComputedStyle(scroller).overflowY !== "auto") scroller = scroller.parentElement;
  return {
    open: true,
    beside: box.left >= edge - 1,
    sheet: Math.abs(box.bottom - innerHeight) < 2 && box.width >= innerWidth - 2,
    // Tiles in the first row (a fieldset grid reports its declared tracks).
    columns: (() => { const tops = [...grid.querySelectorAll(":scope > button")].map((b) => b.offsetTop); const i = tops.findIndex((t) => Math.abs(t - tops[0]) > 1); return i === -1 ? tops.length : i; })(),
    sideScroll: scroller ? scroller.scrollWidth > scroller.clientWidth + 1 : null,
    withinScreen: box.top >= 0 && box.bottom <= innerHeight + 1,
    focus: active ? __e2e.name(active) : null,
    focusInPanel: panel.contains(active),
  };
}`;

type SidePanelState = {
  open: boolean;
  beside?: boolean;
  sheet?: boolean;
  columns?: number;
  sideScroll?: boolean | null;
  withinScreen?: boolean;
  focus: string | null;
  focusInPanel?: boolean;
};

const sidePanel = (page: Page, group: string, opener: string) =>
  page.evaluate(SIDE_PANEL_STATE, group, opener) as Promise<SidePanelState>;

/**
 * Shape catalogs ("More") and the Eyes and Frame rows open beside the design
 * panel instead of growing it; on phones they open as a bottom sheet.
 */
async function testSidePanels(page: Page) {
  const area = "side panels";
  await openTab(page, "design");
  const original = await pressedIn(page, "Common dot shapes");

  await clickByRole(page, "button", "more dot shapes", true);
  await sleep(500);
  let state = await sidePanel(page, "Dot shape", "more dot shapes");
  record(
    area,
    "More opens the catalog beside the panel",
    Boolean(state.open && state.beside),
    JSON.stringify(state),
  );
  record(
    area,
    "catalog shows 4 to 5 columns with no sideways scroll, on screen",
    state.columns !== undefined &&
      state.columns >= 4 &&
      state.columns <= 5 &&
      state.sideScroll === false &&
      state.withinScreen === true,
    `${state.columns} columns, side scroll ${state.sideScroll}, on screen ${state.withinScreen}`,
  );
  record(
    area,
    "search has focus when it opens",
    state.focus === "search dot shapes",
    `focus: ${state.focus}`,
  );

  // ArrowDown leaves search for the picked tile; ArrowRight moves on;
  // Enter applies that shape and the panel stays open to try more.
  await pressKey(page, "ArrowDown", 40);
  const onPicked = await sidePanel(page, "Dot shape", "more dot shapes");
  await pressKey(page, "ArrowRight", 39);
  const moved = await sidePanel(page, "Dot shape", "more dot shapes");
  await pressKey(page, "Enter", 13);
  await sleep(300);
  const applied = await pressedIn(page, "Dot shape");
  state = await sidePanel(page, "Dot shape", "more dot shapes");
  record(
    area,
    "arrow keys move between tiles",
    Boolean(
      onPicked.focusInPanel &&
        moved.focusInPanel &&
        moved.focus &&
        moved.focus !== onPicked.focus,
    ),
    `${onPicked.focus} → ${moved.focus}`,
  );
  record(
    area,
    "Enter applies the shape live and keeps the panel open",
    state.open && applied !== null && applied === moved.focus,
    `applied ${applied}, open ${state.open}`,
  );

  // ArrowDown moves exactly one row (the grid's own column count).
  const focusIndex = `() => {
    const grid = [...document.querySelectorAll("fieldset[aria-label]")].find((el) => __e2e.visible(el) && __e2e.norm(el.getAttribute("aria-label")) === "dot shape");
    return grid ? [...grid.querySelectorAll(":scope > button")].indexOf(document.activeElement) : -1;
  }`;
  const rowStart = (await page.evaluate(focusIndex)) as number;
  await pressKey(page, "ArrowDown", 40);
  const rowNext = (await page.evaluate(focusIndex)) as number;
  record(
    area,
    "ArrowDown moves one row down",
    rowStart >= 0 && rowNext - rowStart === state.columns,
    `${rowStart} → ${rowNext} with ${state.columns} columns`,
  );

  await pressEscape(page);
  state = await sidePanel(page, "Dot shape", "more dot shapes");
  record(
    area,
    "Esc closes it and focus returns to More",
    !state.open && state.focus === "more dot shapes",
    `open ${state.open}, focus ${state.focus}`,
  );

  await clickByRole(page, "button", "more dot shapes", true);
  await sleep(400);
  // A real click on the page outside the panel (Radix dismisses on the
  // click that follows the pointerdown).
  const outside = (await page.evaluate(`() => {
    const panel = [...document.querySelectorAll('[role="dialog"]')].find(__e2e.visible);
    const box = panel ? panel.getBoundingClientRect() : { right: 0 };
    return { x: Math.min(innerWidth - 20, box.right + 120), y: innerHeight - 40 };
  }`)) as { x: number; y: number };
  for (const type of ["mousePressed", "mouseReleased"] as const) {
    await page.cdp.send("Input.dispatchMouseEvent", {
      type,
      x: outside.x,
      y: outside.y,
      button: "left",
      clickCount: 1,
    });
  }
  await sleep(500);
  state = await sidePanel(page, "Dot shape", "more dot shapes");
  record(area, "an outside click closes it", !state.open, `open ${state.open}`);

  // The Eyes and Frame pickers sit inline in their own panes.
  await openTab(page, "eyes");
  const eyesInline = (await page.evaluate(
    `() => { const g = [...document.querySelectorAll("fieldset[aria-label]")].find((el) => __e2e.visible(el) && __e2e.norm(el.getAttribute("aria-label")) === __e2e.norm("Common eye styles")); return Boolean(g && g.closest("#qx-pg-inspector") && !g.closest('[role="dialog"]')); }`,
  )) as boolean;
  record(
    area,
    "the Eyes pane shows its pickers inline",
    eyesInline,
    `inline ${eyesInline}`,
  );

  // The Frame pane opens on its whole library: search, Upload SVG beside
  // it, and no row of common frames to expand.
  await openTab(page, "frame");
  await sleep(300);
  const frameParts = (await page.evaluate(`() => {
    const panel = document.getElementById("qx-pg-inspector");
    const search = panel && panel.querySelector('input[type="search"]');
    const row = search && search.parentElement && search.parentElement.parentElement;
    const buttons = panel ? [...panel.querySelectorAll("button")] : [];
    return {
      search: Boolean(search),
      uploadBesideSearch: Boolean(row && [...row.querySelectorAll(":scope > button")].some((b) => __e2e.name(b) === "upload svg")),
      uploads: buttons.filter((b) => __e2e.name(b) === "upload svg" || __e2e.name(b) === "import svg").length,
      more: buttons.some((b) => __e2e.name(b).startsWith("more frames")),
    };
  }`)) as {
    search: boolean;
    uploadBesideSearch: boolean;
    uploads: number;
    more: boolean;
  };
  record(
    area,
    "the Frame pane shows the whole library, with its search",
    frameParts.search,
    JSON.stringify(frameParts),
  );
  record(
    area,
    "Upload SVG is the one upload button, beside the search, with no More tile",
    frameParts.uploadBesideSearch &&
      frameParts.uploads === 1 &&
      !frameParts.more,
    JSON.stringify(frameParts),
  );
  await openTab(page, "dots");

  if (original)
    await pick(page, "Common dot shapes", original).catch(() => undefined);

  // Phones: no room at the side, so the same catalog is a bottom sheet.
  await page.cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  try {
    await openPlayground(page);
    await openTab(page, "design");
    await clickByRole(page, "button", "more dot shapes", true);
    await sleep(700);
    state = await sidePanel(page, "Dot shape", "more dot shapes");
    record(
      area,
      "on a phone, More opens a bottom sheet",
      Boolean(state.open && state.sheet),
      JSON.stringify(state),
    );
    await pressEscape(page);
    state = await sidePanel(page, "Dot shape", "more dot shapes");
    record(area, "Esc closes the sheet", !state.open, `open ${state.open}`);
  } finally {
    await page.cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await openPlayground(page);
  }
}

/** The style gallery's tiles: buttons labelled "<style>, <category>" in its dialog. */
const GALLERY_TILES = `[...document.querySelectorAll('[role=dialog] button[aria-pressed][aria-label*=", "]')].filter(__e2e.visible)`;

/** Opens the style gallery: "Browse all" beside the Design step's "Pick a look". */
async function openPresetPicker(page: Page) {
  await openTab(page, "style");
  const ok = await page.evaluate(`() => {
    const browse = __e2e.all("button").find((b) => /^browse all/i.test(__e2e.name(b)) && __e2e.visible(b));
    if (!browse) return false;
    __e2e.click(browse);
    return true;
  }`);
  if (!ok) throw new Error("style gallery trigger not found");
  await page.waitFor(`() => ${GALLERY_TILES}.length > 0`, { timeout: 5000 });
}

async function testPresets(page: Page) {
  await setUrlContent(page);
  await openPresetPicker(page);
  const presets = (await page.evaluate(
    `() => ${GALLERY_TILES}.map((o) => o.getAttribute("aria-label").split(", ")[0])`,
  )) as string[];
  await pressEscape(page);
  if (presets.length === 0) {
    record("presets", "preset list", false, "no presets found");
    return;
  }
  for (const preset of presets) {
    try {
      // A dev-server reload (other edits hot-reloading) resets the content.
      if (!(await previewPixels(page).catch(() => null))) {
        await setUrlContent(page);
      }
      await openPresetPicker(page);
      const ok = await page.evaluate(
        `(name) => { const o = ${GALLERY_TILES}.find((x) => x.getAttribute("aria-label").split(", ")[0] === name); if (!o) return false; __e2e.click(o); return true; }`,
        preset,
      );
      if (!ok) throw new Error("option not clickable");
      await sleep(600);
      await pressEscape(page);
      const decoded = await waitForDecode(page, URL_VALUE, 8000);
      record(
        "presets",
        preset,
        decoded === URL_VALUE,
        decoded === URL_VALUE
          ? undefined
          : `decoded ${JSON.stringify(decoded)}`,
      );
    } catch (error) {
      record(
        "presets",
        preset,
        false,
        String(error instanceof Error ? error.message : error),
      );
      await pressEscape(page);
    }
  }
}

async function testTypeSearch(page: Page) {
  await openTab(page, "content");
  await page.evaluate(
    `() => { const card = __e2e.all("button").find((b) => __e2e.name(b) === "more types"); __e2e.click(card); return true; }`,
  );
  await page.waitFor(
    `() => !!__e2e.all("dialog").find((d) => /choose a qr code type/i.test(d.textContent))`,
  );
  const search = async (query: string) => {
    await page.evaluate(
      `(query) => { const input = __e2e.byLabel("Search QR code types"); __e2e.setValue(input, query); return true; }`,
      query,
    );
    await sleep(500);
    return (await page.evaluate(
      `() => { const d = __e2e.all("dialog").find((x) => /choose a qr code type/i.test(x.textContent)); return __e2e.all("button", d).map((b) => __e2e.name(b)).filter((n) => n && n !== "close"); }`,
    )) as string[];
  };
  const cases: [string, string][] = [
    ["wi-fi", "wifi"],
    ["gpay", "upi payment"],
    ["business card", "contact"],
    ["mailto", "email"],
    ["CALENDLY", "cal.com"],
  ];
  for (const [query, expected] of cases) {
    const names = await search(query);
    record(
      "type search",
      `"${query}" finds ${expected}`,
      names.some((name) => name.startsWith(expected)),
      names.slice(0, 4).join(" | "),
    );
  }
  const none = await search("zzzz-no-such-type");
  record(
    "type search",
    "nonsense query shows no types",
    !none.some((name) => name.startsWith("url")),
    none.slice(0, 3).join(" | "),
  );
  await pressEscape(page);
}

async function readClipboard(page: Page): Promise<string> {
  return (await page.evaluate(
    `async () => { try { return await navigator.clipboard.readText(); } catch (e) { return "ERROR " + e; } }`,
  )) as string;
}

/**
 * Runs an item of the top bar's More menu (Copy SVG, Get code and the other
 * outputs live there since the editor got its own top bar). A real mouse
 * click: the menu's items ignore synthetic clicks.
 */
async function runMoreMenuItem(page: Page, item: string) {
  await clickByRole(page, "button", "more", true);
  await sleep(400);
  const ok = await mouseClick(
    page,
    `(item) => [...document.querySelectorAll('[role="menuitem"]')].find((el) => __e2e.name(el).startsWith(item))`,
    item,
  );
  if (!ok) throw new Error(`No "${item}" in the More menu`);
  await sleep(300);
}

async function testCopy(page: Page) {
  await setUrlContent(page);
  await page.cdp.send("Browser.grantPermissions", {
    origin: new URL(BASE_URL).origin,
    permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"],
  });
  await page.evaluate(
    `async () => { await navigator.clipboard.writeText(""); return true; }`,
  );
  await runMoreMenuItem(page, "copy svg");
  await sleep(1500);
  const svg = await readClipboard(page);
  const svgOk =
    svg.trimStart().startsWith("<svg") && xmlProblems(svg).length === 0;
  const decoded = svgOk
    ? decodeLikePhone(rasterizeSvg(svg, { width: 240, pad: 20 }), URL_VALUE)
    : null;
  record(
    "copy",
    "Copy SVG puts well-formed SVG on the clipboard",
    svgOk,
    svgOk ? undefined : svg.slice(0, 120),
  );
  record(
    "copy",
    "copied SVG decodes to the content",
    decoded === URL_VALUE,
    `decoded ${JSON.stringify(decoded)}`,
  );

  await runMoreMenuItem(page, "get code");
  await sleep(800);
  // Get code opens on the React tab: its code card's Copy button (the
  // install line has its own "Copy command").
  const copied = await page.evaluate(
    `() => { const dialog = [...document.querySelectorAll('[role="dialog"]')].at(-1); const b = dialog && __e2e.byRole("button", "copy", { exact: true, root: dialog }); if (!b) return false; __e2e.click(b); return true; }`,
  );
  if (!copied) throw new Error('No "Copy" button in the Get code dialog');
  await sleep(800);
  const code = await readClipboard(page);
  record(
    "copy",
    "Copy code puts a qrdx React snippet on the clipboard",
    // The content as the component's value prop, not just anywhere.
    /from ["']qrdx["']/.test(code) &&
      code.includes(`value=${JSON.stringify(URL_VALUE)}`),
    code.slice(0, 120),
  );
  await pressEscape(page);
}

async function testDownloads(page: Page, downloadDir: string) {
  await setUrlContent(page);
  const formats = ["png", "svg", "pdf", "eps"];
  for (const format of formats) {
    try {
      for (const file of readdirSync(downloadDir))
        rmSync(join(downloadDir, file), { force: true });
      // The bar's Download names the chosen format ("Download PNG")
      await page.evaluate(
        `() => { const b = __e2e.all("button").find((x) => /^download( [a-z]+)?$/.test(__e2e.name(x)) && x.closest(".qx-pg-top, .qx-pg-bottom") && __e2e.visible(x)); if (!b) throw new Error('No button named "download …"'); __e2e.click(b); return true; }`,
      );
      await page.waitFor(
        `() => !!__e2e.all("dialog").find((d) => /download qr code/i.test(d.textContent))`,
      );
      await page.evaluate(
        `(format) => { const d = __e2e.all("dialog").find((x) => /download qr code/i.test(x.textContent)); const tab = __e2e.byRole("tab", "image file", { root: d }); if (tab) __e2e.click(tab); const r = __e2e.all("option", d).find((o) => __e2e.name(o) === format); __e2e.click(r); return true; }`,
        format,
      );
      await sleep(400);
      await page.evaluate(
        `() => { const d = __e2e.all("dialog").find((x) => /download qr code/i.test(x.textContent)); const b = __e2e.all("button", d).find((x) => __e2e.name(x).startsWith("download")); __e2e.click(b); return true; }`,
      );
      let file: string | undefined;
      for (let i = 0; i < 60 && !file; i++) {
        await sleep(250);
        // The format's own file: headless Chrome can leave other files in
        // the folder (a downloads.html no download event names)
        file = readdirSync(downloadDir).find(
          (name) =>
            !name.endsWith(".crdownload") && name.endsWith(`.${format}`),
        );
      }
      await pressEscape(page);
      if (!file) {
        record("download", format, false, "no file was downloaded");
        continue;
      }
      const bytes = readFileSync(join(downloadDir, file));
      let ok = false;
      let detail = file;
      if (format === "png") {
        const image = await decodePng(new Uint8Array(bytes));
        if (image) {
          // Place the PNG on white paper with a quiet zone, as when printed.
          const pad = Math.round(image.width / 8);
          const page = createImage(
            image.width + 2 * pad,
            image.height + 2 * pad,
          );
          for (let y = 0; y < image.height; y++) {
            for (let x = 0; x < image.width; x++) {
              const from = (y * image.width + x) * 4;
              const to = ((y + pad) * page.width + x + pad) * 4;
              const alpha = (image.data[from + 3] as number) / 255;
              for (let c = 0; c < 3; c++) {
                page.data[to + c] =
                  (image.data[from + c] as number) * alpha + 255 * (1 - alpha);
              }
            }
          }
          ok = decodeLikePhone(page, URL_VALUE) === URL_VALUE;
          detail += ` ${image.width}×${image.height}, sharp decode ${decodeQR(page) === URL_VALUE ? "ok" : "fails"}`;
        } else {
          detail += " not a PNG";
        }
      } else if (format === "svg") {
        const text = bytes.toString("utf8");
        const problems = xmlProblems(text);
        ok =
          problems.length === 0 &&
          decodeLikePhone(
            rasterizeSvg(text, { width: 240, pad: 20 }),
            URL_VALUE,
          ) === URL_VALUE;
        detail += problems.length ? ` ${problems.join("; ")}` : "";
      } else if (format === "pdf") {
        ok =
          bytes.subarray(0, 5).toString("latin1") === "%PDF-" &&
          bytes.toString("latin1").trimEnd().endsWith("%%EOF");
      } else {
        const text = bytes.toString("latin1");
        ok =
          text.startsWith("%!PS-Adobe-3.0 EPSF-3.0") &&
          /%%BoundingBox: 0 0 \d+ \d+/.test(text) &&
          text.trimEnd().endsWith("%%EOF");
      }
      record("download", format, ok, detail);
    } catch (error) {
      record(
        "download",
        format,
        false,
        String(error instanceof Error ? error.message : error),
      );
      await pressEscape(page);
    }
  }
}

// ── Art tab links (hub phase 3) ─────────────────────────────────────────────

/** The design's art mode as the editor saved it ("logo", "halftone"), or null. */
async function savedArtMode(page: Page): Promise<string | null> {
  return (await page.evaluate(
    `() => { try { return JSON.parse(localStorage.getItem("editor-storage"))?.state?.themeState?.styles?.art?.mode ?? null; } catch { return null; } }`,
  )) as string | null;
}

/** The Art tab's mode toggle, as shown ("Off", "Logo QR", …). */
async function pickedArtMode(page: Page): Promise<string | null> {
  return (await page.evaluate(
    `() => { const group = document.querySelector('[aria-label="Art mode"]'); const on = group && [...group.querySelectorAll('[role=radio]')].find((b) => b.getAttribute("aria-checked") === "true"); return on ? on.textContent.trim() : null; }`,
  )) as string | null;
}

async function openPlaygroundAt(page: Page, path: string) {
  await page.goto(`${BASE_URL}${path}`, { wait: 3000 });
  await install(page);
  await page.waitFor(
    `() => !!(window.__e2e && __e2e.byRole("tab", "content"))`,
    { timeout: 30_000 },
  );
  await sleep(500);
}

/** Clicks the first sample in the Art tab's sample grid. */
async function pickArtSample(page: Page) {
  const ok = await page.evaluate(
    `() => { const grid = [...document.querySelectorAll("[aria-label]")].find((el) => /^try a sample (logo|photo)$/i.test(el.getAttribute("aria-label"))); const tile = grid && grid.querySelector("button[aria-pressed]"); if (!tile) return false; tile.click(); return true; }`,
  );
  if (!ok) throw new Error("No sample in the Art tab");
}

const waitForArtMode = (page: Page, mode: "logo" | "halftone") =>
  page.waitFor(
    `() => { try { return JSON.parse(localStorage.getItem("editor-storage"))?.state?.themeState?.styles?.art?.mode === "${mode}"; } catch { return false; } }`,
    { timeout: 20_000 },
  );

async function testArtTabLinks(page: Page) {
  // A visitor with no saved design.
  await page.evaluate(
    `() => { localStorage.removeItem("editor-storage"); return true; }`,
  );
  await openPlaygroundAt(page, "/playground?tab=art&art=logo");
  const search = await page.evaluate(`() => location.search`);
  record(
    "art tab",
    "?tab=art&art=logo is applied once, then left out of the address",
    search === "?tab=art",
    String(search),
  );
  const picked = await pickedArtMode(page);
  const untouched = await savedArtMode(page);
  record(
    "art tab",
    "it opens the Art tab on Logo QR without changing the design",
    picked === "Logo QR" && untouched === null,
    `picked ${picked}, art ${untouched}`,
  );

  await pickArtSample(page);
  await waitForArtMode(page, "logo");
  await clickByRole(page, "button", "undo", true);
  await sleep(700);
  const undone = await savedArtMode(page);
  record(
    "art tab",
    "Undo takes back the logo picked there",
    undone === null,
    `art after undo: ${undone}`,
  );

  // An Image QR design: the link switches it to Logo QR, and the toast's
  // Undo brings Image QR back.
  await clickByRole(page, "option", "image qr", true);
  await sleep(500);
  await pickArtSample(page);
  await waitForArtMode(page, "halftone");
  await openPlaygroundAt(page, "/playground?tab=art&art=logo");
  const switched = await savedArtMode(page);
  const switchedSearch = await page.evaluate(`() => location.search`);
  record(
    "art tab",
    "art=logo switches an Image QR design to Logo QR",
    switched === "logo" && switchedSearch === "?tab=art",
    `art ${switched}, address ${switchedSearch}`,
  );
  const toastUndo = await page.evaluate(
    `() => { const toast = [...document.querySelectorAll("[data-sonner-toast]")].find((t) => /Opened Logo QR/.test(t.textContent)); const undo = toast && [...toast.querySelectorAll("button")].find((b) => b.textContent.trim() === "Undo"); if (!undo) return false; undo.click(); return true; }`,
  );
  await sleep(700);
  const restored = await savedArtMode(page);
  record(
    "art tab",
    "the toast's Undo brings Image QR back",
    toastUndo === true && restored === "halftone",
    `toast ${toastUndo}, art ${restored}`,
  );

  // The Design tab's old Art section link opens Art: the Design step with
  // its "Picture in the code" group open.
  await openPlaygroundAt(page, "/playground?tab=customisations&section=art");
  const legacy = (await page.evaluate(
    `() => ({ search: location.search, tab: document.querySelector('.qx-pg-g[data-group="art"][data-open]') ? "Art" : [...document.querySelectorAll('[role=tab][aria-selected="true"]')].map((t) => t.textContent.trim()).join() })`,
  )) as { search: string; tab: string };
  record(
    "art tab",
    "?tab=customisations&section=art lands on the Art tab",
    legacy.search === "?tab=art" && legacy.tab === "Art",
    `${legacy.search} ${legacy.tab}`,
  );

  // Leave a plain design for the suites after this one.
  await page.evaluate(
    `() => { localStorage.removeItem("editor-storage"); return true; }`,
  );
  await openPlayground(page);
}

// ── Community preview ───────────────────────────────────────────────────────

/** The foreground color of the design saved in this browser. */
const savedFgColor = (page: Page) =>
  page.evaluate(
    `() => { try { return JSON.stringify(JSON.parse(localStorage.getItem("editor-storage"))?.state?.themeState?.styles?.fgColor ?? null); } catch { return null; } }`,
  ) as Promise<string | null>;

/**
 * Browsing a theme on /community leaves the visitor's own design alone;
 * "Use in editor" on its page puts the theme in, and Undo brings their
 * design back. Needs at least one published theme in the community.
 */
async function testCommunityPreview(page: Page) {
  // The visitor's own color, as savedFgColor reports it (JSON).
  const mine = '"#0b6e4f"';
  // A design of the visitor's own, saved in this browser.
  await page.evaluate(
    `() => { const raw = JSON.parse(localStorage.getItem("editor-storage") ?? "null"); if (!raw) return false; raw.state.themeState.styles.fgColor = "#0b6e4f"; raw.state.themeCheckpoint = raw.state.themeState; localStorage.setItem("editor-storage", JSON.stringify(raw)); return true; }`,
  );
  await page.goto(`${BASE_URL}/community/themes`, { wait: 3000 });
  await install(page);
  // A card is a link named "<name>, Theme" to the theme's own page.
  const card = `() => __e2e.all("link").find((a) => __e2e.visible(a) && /, theme$/.test(__e2e.name(a)))`;
  await page.waitFor(`() => !!(${card})()`, { timeout: 60_000 });
  const before = await savedFgColor(page);
  await page.evaluate(`() => { __e2e.click((${card})()); return true; }`);
  await page.waitFor(
    `() => location.pathname.startsWith("/community/themes/") && !!(window.__e2e && __e2e.byRole("button", "use in editor"))`,
    { timeout: 60_000 },
  );
  await install(page);
  await sleep(800);
  const browsed = await savedFgColor(page);
  record(
    "community",
    "opening a theme's page leaves the saved design alone",
    before === mine && browsed === mine,
    `before ${before}, on its page ${browsed}`,
  );

  await clickByRole(page, "button", "use in editor", true);
  await page.waitFor(
    `() => location.pathname === "/playground" && !!(window.__e2e && __e2e.byRole("tab", "content"))`,
    { timeout: 60_000 },
  );
  await install(page);
  await sleep(800);
  const used = await savedFgColor(page);
  await clickByRole(page, "button", "undo", true);
  await sleep(700);
  const undone = await savedFgColor(page);
  record(
    "community",
    "Use in editor puts the theme in, one Undo from the old design",
    used !== mine && undone === mine,
    `used ${used}, after undo ${undone}`,
  );

  // Leave a plain design for the suites after this one.
  await page.evaluate(
    `() => { localStorage.removeItem("editor-storage"); return true; }`,
  );
  await openPlayground(page);
}

// ── Cookie banner vs the left panel's overlays ─────────────────────────────

/**
 * With the cookie banner up (a first visit), the color pickers and side
 * panels the left panel opens keep clear of it: none is drawn across it.
 */
async function testCookieBannerOverlays(page: Page) {
  // A first visit: no consent choice stored, so the banner shows.
  await page.cdp.send("Network.deleteCookies", {
    name: "c15t",
    url: BASE_URL,
  });
  await page.evaluate(
    `() => { localStorage.removeItem("c15t"); return true; }`,
  );
  // The Colors group: its four color pickers open popovers near the banner.
  await page.goto(`${BASE_URL}/playground?tab=design&section=colors`, {
    wait: 4000,
  });
  await install(page);
  await page.waitFor(
    `() => { const b = document.querySelector('section[aria-labelledby="cookie-banner-title"]'); return !!b && b.getBoundingClientRect().height > 0 && !!document.querySelector('.qx-pg-g[data-group="colors"][data-open]'); }`,
    { timeout: 30_000 },
  );
  const result = (await page.evaluate(`async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const banner = document.querySelector('section[aria-labelledby="cookie-banner-title"]');
    const panel = [...document.querySelectorAll('[role="tabpanel"]')].find((p) => p.getBoundingClientRect().height > 0) || document.body;
    const openers = [...panel.querySelectorAll("button")].filter((b) => /: /.test(b.getAttribute("aria-label") || "") || /More$/.test(b.textContent.trim()));
    const crossed = [];
    for (const opener of openers.slice(0, 12)) {
      const name = (opener.getAttribute("aria-label") || opener.textContent.trim()).split(":")[0];
      opener.scrollIntoView({ block: "end" });
      await sleep(250);
      __e2e.click(opener);
      await sleep(800);
      const overlay = [...document.querySelectorAll("[data-radix-popper-content-wrapper]")].at(-1);
      const b = banner.getBoundingClientRect();
      if (overlay) {
        const r = overlay.getBoundingClientRect();
        const area = Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top));
        if (area > 0) crossed.push(name + " " + Math.round(area) + " px²");
      }
      for (const t of [document, document.activeElement || document.body]) t.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await sleep(400);
    }
    return { opened: openers.length, crossed };
  }`)) as { opened: number; crossed: string[] };
  record(
    "cookie banner",
    "the left panel's pickers and side panels keep clear of the banner",
    result.opened > 0 && result.crossed.length === 0,
    `${result.opened} opened${result.crossed.length ? `; across the banner: ${result.crossed.join(", ")}` : ""}`,
  );
  // Leave the banner dismissed for the suites after this one.
  await openPlayground(page);
}

// ── Landing pages → playground ──────────────────────────────────────────────

interface SavedEditor {
  contentType: string | null;
  value: string;
  config: Record<string, unknown> | null;
  preset: string | null;
  styles: Record<string, unknown>;
}

/** What the editor saved in this browser: content and look. */
async function savedEditor(page: Page): Promise<SavedEditor> {
  return (await page.evaluate(
    `() => { const s = JSON.parse(localStorage.getItem("editor-storage") ?? "null")?.state ?? {}; return { contentType: s.contentType ?? null, value: s.value ?? "", config: (s.contentConfigs ?? {})[s.contentType] ?? null, preset: s.themeState?.preset ?? null, styles: s.themeState?.styles ?? {} }; }`,
  )) as SavedEditor;
}

/** The design a `style` link value holds, read without the app's code. */
function styleOf(href: string): Record<string, unknown> | null {
  const value = new URL(href, BASE_URL).searchParams.get("style");
  if (!value?.startsWith("1.")) return null;
  return JSON.parse(Buffer.from(value.slice(2), "base64url").toString("utf8"));
}

/**
 * Clicks the link `pick` finds on `path` (a function source returning an
 * anchor), then waits for the playground to apply it. Returns its href.
 */
async function followToPlayground(
  page: Page,
  path: string,
  pick: string,
): Promise<string> {
  await page.goto(`${BASE_URL}${path}`, { wait: 3000 });
  await install(page);
  const href = (await page.waitFor(
    `() => { const a = (${pick})(); if (!a) return null; a.scrollIntoView({ block: "center" }); return a.getAttribute("href"); }`,
    { timeout: 30_000 },
  )) as string;
  await page.evaluate(
    `() => { const a = (${pick})(); __e2e.click(a); return true; }`,
  );
  await page.waitFor(
    `() => location.pathname === "/playground" && !!(window.__e2e && __e2e.byRole("tab", "content"))`,
    { timeout: 60_000 },
  );
  // Applied once, then the one-shot parameters leave the address.
  await page.waitFor(
    `() => !/[?&#](type|preset|style|sample|url)=/.test(location.href)`,
    {
      timeout: 20_000,
    },
  );
  await sleep(800);
  return href;
}

/** The value of the field labelled `label` in the content form. */
const fieldValue = (page: Page, label: string) =>
  page.evaluate(
    `(label) => { const el = __e2e.byLabel(label); return el ? el.value : null; }`,
    label,
  ) as Promise<string | null>;

async function testLandingHandoffs(page: Page) {
  // No marketing site here (a self-hosted copy, or local development without
  // SITE_ORIGIN): / opens the playground and the generator pages are read on
  // qrdx.dev, so there's no page to hand off from.
  const home = await fetch(`${BASE_URL}/`, { redirect: "manual" });
  await home.body?.cancel();
  if (home.status >= 300 && home.status < 400) {
    console.log(
      `  - landing hand-offs — skipped: no home page on this server (${home.status} → ${home.headers.get("location")})`,
    );
    return;
  }
  const fresh = () =>
    page.evaluate(
      `() => { localStorage.removeItem("editor-storage"); return true; }`,
    );

  // 0. The home page as a crawler gets it (no JavaScript): every content type
  //    it opens in the playground also has a plain link to its generator
  //    page, and no link sits inside another.
  const html = await (await fetch(`${BASE_URL}/`)).text();
  const anchors = [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map(
    (match) => (match[1] ?? "").replaceAll("&amp;", "&"),
  );
  const generatorPages = new Set(
    anchors.filter((href) => /^\/qr-code-generator\/[a-z-]+$/.test(href)),
  );
  const openedTypes = new Set(
    anchors
      .filter((href) => href.startsWith("/playground?"))
      .map((href) => new URL(href, BASE_URL).searchParams.get("type"))
      .filter((type): type is string => Boolean(type)),
  );
  const unlinked = [...openedTypes].filter(
    (type) => !generatorPages.has(`/qr-code-generator/${type}`),
  );
  let depth = 0;
  let deepest = 0;
  for (const [tag] of html.matchAll(/<\/?a\b[^>]*>/g)) {
    depth += tag.startsWith("</") ? -1 : 1;
    deepest = Math.max(deepest, depth);
  }
  record(
    "landing hand-offs",
    "the server-rendered home page links the generator page of every type it opens in the playground",
    openedTypes.size > 20 && unlinked.length === 0,
    `${openedTypes.size} types opened, ${generatorPages.size} generator pages linked${unlinked.length ? `, missing ${unlinked.join(", ")}` : ""}`,
  );
  record(
    "landing hand-offs",
    "no link on the home page sits inside another",
    deepest === 1,
    `deepest <a> nesting ${deepest}`,
  );

  // 1. A content tile on the home wall: its type, its theme, and a sample
  //    the visitor edits, ready to download.
  await fresh();
  const wifiHref = await followToPlayground(
    page,
    "/",
    `() => [...document.querySelectorAll('#gallery a[href^="/playground?"]')].find((a) => /[?&]type=wifi(&|$)/.test(a.getAttribute("href")))`,
  );
  const wifiPreset = new URL(wifiHref, BASE_URL).searchParams.get("preset");
  const wifi = await savedEditor(page);
  record(
    "landing hand-offs",
    "home wall Wi-Fi tile links the type, its theme and a sample",
    /[?&]sample=1/.test(wifiHref) && Boolean(wifiPreset),
    wifiHref,
  );
  record(
    "landing hand-offs",
    "the playground opens on Wi-Fi in that theme",
    wifi.contentType === "wifi" && wifi.preset === wifiPreset,
    `type ${wifi.contentType}, preset ${wifi.preset}`,
  );
  const ssid = await fieldValue(page, "Network Name");
  record(
    "landing hand-offs",
    "its form holds QRdx's sample, ready to edit",
    ssid === "QRdx Sample" && (wifi.config?.ssid as string) === "QRdx Sample",
    `field ${ssid}`,
  );
  const wifiPayload = expectedPayload({
    type: "wifi",
    ssid: "QRdx Sample",
    password: "sample-only",
    encryption: "WPA",
  });
  const wifiRead = await waitForDecode(page, wifiPayload);
  record(
    "landing hand-offs",
    "the preview scans as the sample, so it can be downloaded",
    wifi.value === wifiPayload && wifiRead === wifiPayload,
    `decoded ${wifiRead}`,
  );

  // 2. A framed tile: the frame travels in a style; a payment type opens
  //    with its empty form (no sample payment details).
  await fresh();
  const upiHref = await followToPlayground(
    page,
    "/",
    `() => [...document.querySelectorAll('#gallery a[href^="/playground?"]')].find((a) => /[?&]type=upi(&|$)/.test(a.getAttribute("href")))`,
  );
  const upiStyle = styleOf(upiHref);
  const upi = await savedEditor(page);
  const frame = upi.styles.frame as { style?: string } | undefined;
  record(
    "landing hand-offs",
    "home wall UPI tile opens its framed design on UPI, with an empty form",
    upi.contentType === "upi" &&
      upiStyle !== null &&
      frame?.style === (upiStyle.r as { style?: string } | undefined)?.style &&
      upi.styles.bodyPattern === upiStyle.p &&
      upi.value === "",
    `type ${upi.contentType}, frame ${frame?.style}, value "${upi.value}"`,
  );

  // 3. A design on a generator page.
  await fresh();
  const designHref = await followToPlayground(
    page,
    "/qr-code-generator/wifi",
    `() => { const list = [...document.querySelectorAll("ul[aria-label]")].find((ul) => /designs$/i.test(ul.getAttribute("aria-label"))); return list && list.querySelector('a[href^="/playground?"]'); }`,
  );
  const designStyle = styleOf(designHref);
  const designPreset = new URL(designHref, BASE_URL).searchParams.get("preset");
  const design = await savedEditor(page);
  record(
    "landing hand-offs",
    "a Wi-Fi design on its generator page opens on Wi-Fi in that design",
    design.contentType === "wifi" &&
      (designStyle
        ? design.styles.bodyPattern === designStyle.p &&
          design.preset === (designStyle.k ?? null)
        : design.preset === designPreset) &&
      (design.config?.ssid as string) === "QRdx Sample",
    `${designHref} → type ${design.contentType}, preset ${design.preset}`,
  );

  // 4. A use case on the home page: its type, in its illustration's look.
  await fresh();
  const useCaseHref = await followToPlayground(
    page,
    "/",
    `() => [...document.querySelectorAll('#use-cases a[href^="/playground?"]')].find((a) => /^guest wi-fi:/i.test(a.getAttribute("aria-label") ?? ""))`,
  );
  const useCaseStyle = styleOf(useCaseHref);
  const useCase = await savedEditor(page);
  record(
    "landing hand-offs",
    "the Guest Wi-Fi use case opens on Wi-Fi in its look",
    useCase.contentType === "wifi" &&
      useCaseStyle !== null &&
      useCase.styles.bodyPattern === useCaseStyle.p &&
      useCase.styles.cornerEyePattern === useCaseStyle.c,
    `${useCaseHref} → ${useCase.contentType}, ${useCase.styles.bodyPattern}`,
  );

  // 5. The hero's mini editor: the picked look and the typed address.
  await fresh();
  const heroHref = await followToPlayground(
    page,
    "/",
    `() => __e2e.byRole("link", "customize in the playground")`,
  );
  const hero = await savedEditor(page);
  const heroStyle = styleOf(heroHref);
  record(
    "landing hand-offs",
    "the hero carries its look and the typed address after the #",
    heroHref.includes("#url=") &&
      hero.contentType === "url" &&
      /^https:\/\/qrdx\.dev\/?$/.test(hero.value) &&
      heroStyle !== null &&
      hero.styles.bodyPattern === heroStyle.p &&
      (hero.styles.frame as { style?: string } | undefined)?.style ===
        (heroStyle.r as { style?: string } | undefined)?.style,
    `${heroHref} → ${hero.value}, ${hero.styles.bodyPattern}`,
  );

  // 6. Two separate targets where people point: the link on top at each spot.
  await page.goto(`${BASE_URL}/`, { wait: 3000 });
  await install(page);
  const linkAt = (x: number, y: number) =>
    page.evaluate(
      `(x, y) => { const a = document.elementFromPoint(x, y)?.closest("a"); return a ? a.getAttribute("href") : null; }`,
      x,
      y,
    ) as Promise<string | null>;
  const centerOf = (selector: string) =>
    page.waitFor(
      `() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }`,
      { timeout: 20_000 },
    ) as Promise<{ x: number; y: number }>;

  const typeName = await centerOf(
    '#use-cases a[href="/qr-code-generator/wifi"]',
  );
  await sleep(300);
  const onName = await linkAt(typeName.x, typeName.y);
  const card = await centerOf("#use-cases li:nth-child(3) h3");
  const onCard = await linkAt(card.x, card.y);
  record(
    "landing hand-offs",
    "a use case's type name opens its generator page; the rest of the card opens the playground",
    onName === "/qr-code-generator/wifi" &&
      (onCard ?? "").startsWith("/playground?type=wifi"),
    `name → ${onName}, card → ${onCard}`,
  );

  const tile = await centerOf('[data-wall-tile="type-wifi"]');
  await page.cdp.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: tile.x,
    y: tile.y,
  });
  await sleep(400);
  const onCode = await linkAt(tile.x, tile.y);
  const chipName = await centerOf(
    '[data-wall-tile="type-wifi"] a[href="/qr-code-generator/wifi"]',
  );
  // Moving to the name keeps the pointer on the tile, so its chip stays.
  await page.cdp.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: chipName.x,
    y: chipName.y,
  });
  await sleep(400);
  const onChip = await linkAt(chipName.x, chipName.y);
  record(
    "landing hand-offs",
    "a wall tile's code opens the playground; its name opens the generator page",
    (onCode ?? "").startsWith("/playground?type=wifi") &&
      onChip === "/qr-code-generator/wifi",
    `code → ${onCode}, name → ${onChip}`,
  );

  // Leave a plain design for the suites after this one.
  await fresh();
  await openPlayground(page);
}

// ── Languages ───────────────────────────────────────────────────────────────

/** The playground in other languages: /es/playground and friends. */
const LANGUAGE_CHECKS: Locale[] = ["es", "ja", "de", "hi"];

/** Console errors and exceptions (hydration warnings included) while `run` runs. */
async function consoleDuring(page: Page, run: () => Promise<void>) {
  const errors: string[] = [];
  const listener = (event: {
    method: string;
    params: {
      type?: string;
      args?: { value?: unknown; description?: string }[];
      exceptionDetails?: { exception?: { description?: string } };
    };
  }) => {
    if (event.method === "Runtime.exceptionThrown") {
      errors.push(
        event.params.exceptionDetails?.exception?.description ?? "exception",
      );
    } else if (
      event.method === "Runtime.consoleAPICalled" &&
      event.params.type === "error"
    ) {
      errors.push(
        (event.params.args ?? [])
          .map((arg) => String(arg.value ?? arg.description ?? ""))
          .join(" "),
      );
    }
  };
  page.cdp.on(listener);
  try {
    await run();
  } finally {
    page.cdp.off(listener);
  }
  return errors;
}

async function testLanguages(page: Page) {
  for (const locale of LANGUAGE_CHECKS) {
    const read = (name: string) =>
      JSON.parse(
        readFileSync(join(__dirname, `../messages/${name}.json`), "utf8"),
      ) as { editor?: { playground?: { steps?: Record<string, string> } } };
    const catalog = read(locale);
    // The panel's three steps; a catalog that hasn't translated them yet shows the English
    const tabs = {
      ...read("en").editor?.playground?.steps,
      ...catalog.editor?.playground?.steps,
    };
    const path = localizePath("/playground", locale);
    const errors = await consoleDuring(page, async () => {
      await page.goto(`${BASE_URL}${path}`, { wait: 3000 });
      await install(page);
      await page.waitFor(
        `() => !!(window.__e2e && __e2e.byRole("tab", ${JSON.stringify(tabs.content ?? "content")}))`,
        { timeout: 30_000 },
      );
    });
    const lang = await page.evaluate("() => document.documentElement.lang");
    record("languages", `${path} lang`, lang === locale, `lang=${lang}`);
    const found = (await page.evaluate(
      `(names) => names.filter((name) => !!__e2e.byRole("tab", name, { exact: true }))`,
      [tabs.content, tabs.design, tabs.download].filter(Boolean),
    )) as string[];
    record(
      "languages",
      `${path} tabs in ${LOCALE_INFO[locale].englishName}`,
      found.length === 3,
      found.join(", ") || "none found",
    );
    const robots = await page.evaluate(
      `() => document.querySelector('meta[name="robots"]')?.content ?? ""`,
    );
    record(
      "languages",
      `${path} stays out of search until reviewed`,
      /noindex/.test(String(robots)),
      String(robots),
    );
    record(
      "languages",
      `${path} console`,
      errors.length === 0,
      errors.slice(0, 2).join(" | ") || "no errors or hydration warnings",
    );
  }
  // Back to English for the suites after this one.
  await openPlayground(page);
}

// ── Main ────────────────────────────────────────────────────────────────────

async function main() {
  if (!(await serverIsUp(`${BASE_URL}/playground`))) {
    console.log(
      `SKIP: no dev server at ${BASE_URL} (start it, or set E2E_BASE_URL)`,
    );
    return 0;
  }
  if (!findChrome()) {
    console.log("SKIP: Chrome not found (set CHROME_PATH)");
    return 0;
  }
  const downloadDir = mkdtempSync(join(tmpdir(), "qrdx-e2e-downloads-"));
  const page = await launch({ downloadDir });
  const suites: [string, (page: Page) => Promise<void>][] = [
    ["content types", testContentTypes],
    ["type picker search", testTypeSearch],
    ["design pickers", testDesignPickers],
    ["undo / redo", testUndoRedo],
    ["side panels", testSidePanels],
    ["presets", testPresets],
    ["copy", testCopy],
    ["downloads", (p) => testDownloads(p, downloadDir)],
    ["art tab links", testArtTabLinks],
    ["community preview", testCommunityPreview],
    ["cookie banner", testCookieBannerOverlays],
    ["landing hand-offs", testLandingHandoffs],
    ["languages", testLanguages],
  ];
  const selected = process.env.E2E_SUITES?.split(",").map((s) => s.trim());
  try {
    await openPlayground(page);
    for (const [name, run] of suites) {
      if (selected && !selected.includes(name)) continue;
      console.log(`\n${name}`);
      try {
        await run(page);
      } catch (error) {
        record(
          name,
          "suite",
          false,
          String(error instanceof Error ? error.message : error),
        );
        await openPlayground(page);
      }
    }
  } finally {
    await page.close();
    rmSync(downloadDir, { recursive: true, force: true });
  }
  const failed = results.filter((r) => !r.ok);
  console.log(
    `\n${results.length - failed.length} passed, ${failed.length} failed (${results.length} checks)`,
  );
  if (page.consoleErrors.length) {
    console.log(
      `page errors seen: ${page.consoleErrors.length} (first: ${page.consoleErrors[0]?.split("\n")[0]})`,
    );
  }
  return failed.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
