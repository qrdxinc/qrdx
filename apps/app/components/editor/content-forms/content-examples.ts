import type { ContentType, QRContentConfig } from "@/types/qr-content";

type Example<T extends ContentType> = Omit<
  Extract<QRContentConfig, { type: T }>,
  "type"
>;

/**
 * Made-up sample data per content type, so people exploring see a working
 * code in one click. Names, numbers and handles are fictional: phone numbers
 * use the reserved 555-01xx range, payment IDs point at no real account, and
 * crypto addresses fail their checksums so wallets refuse them.
 */
export const CONTENT_EXAMPLES: { [T in ContentType]: Example<T> } = {
  url: { url: "https://example.com/spring-menu" },
  text: {
    text: "Table 12 · Guest Wi-Fi: BloomCafe · Ask us about today's specials",
  },
  email: {
    recipient: "hello@example.com",
    subject: "Table for two on Friday",
    body: "Hi! I'd like to book a table for two at 7 pm on Friday.",
  },
  phone: { phoneNumber: "+1 202 555 0142" },
  sms: {
    phoneNumber: "+1 202 555 0142",
    message: "Hi! Confirming my booking for Friday at 7 pm.",
  },
  whatsapp: {
    phoneNumber: "+1 202 555 0142",
    message: "Hi! Are you open this Sunday?",
  },
  wifi: {
    ssid: "Bloom Café Guest",
    password: "fresh-flowers-24",
    encryption: "WPA",
    hidden: false,
  },
  vcard: {
    firstName: "Alex",
    lastName: "Rivera",
    organization: "Rivera Design Studio",
    phone: "+1 202 555 0142",
    email: "alex@example.com",
  },
  maps: { location: "37.7955, -122.3937" },
  facebook: { profileUrl: "https://www.facebook.com/bloomandleafstudio" },
  instagram: { username: "bloomandleaf.studio" },
  reddit: { subreddit: "web_design" },
  tiktok: { username: "bloomandleaf.studio" },
  twitter: { username: "bloomandleaf" },
  linkedin: { profileUrl: "https://www.linkedin.com/in/alex-rivera-example" },
  youtube: { channelUrl: "https://www.youtube.com/@bloomandleafstudio" },
  pinterest: { username: "bloomandleaf" },
  snapchat: { username: "bloomandleaf" },
  threads: { username: "bloomandleaf.studio" },
  upi: {
    upiId: "alexrivera@examplebank",
    name: "Alex Rivera",
    amount: "250",
    note: "Coffee and cake",
  },
  paypal: { paypalUrl: "https://paypal.me/bloomandleafexample" },
  "google-review": { placeId: "ChIJN1t_tDeuEmsRUsoyG83frY4" },
  venmo: { username: "Alex-Rivera-Example", amount: "12.50", note: "Lunch" },
  spotify: { uri: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M" },
  bitcoin: {
    address: "bc1qexampleexampleexampleexampleexample0",
    label: "Bloom Café",
    message: "Example payment",
  },
  ethereum: { address: "0xAbCdEf0123456789aBcDeF0123456789AbCdEf01" },
  etsy: { shopUrl: "https://www.etsy.com/shop/BloomAndLeafExample" },
  dubsh: { shortUrl: "https://dub.sh/qrdx-example", source: "manual" },
  "google-drive": {
    url: "https://drive.google.com/file/d/1ExampleSpringMenuFileId/view",
    name: "Spring menu.pdf",
    source: "manual",
  },
  attendance: {
    formUrl: "https://docs.google.com/forms/d/e/example-sign-in/viewform",
  },
  amazon: { productUrl: "https://www.amazon.com/dp/B0EXAMPLE01" },
  flipkart: {
    productUrl: "https://www.flipkart.com/example-ceramic-mug/p/itmexample01",
  },
  calcom: { bookingUrl: "https://cal.com/alex-rivera-example/30min" },
  // Added 2026-11-11. Bank details use the standards' own sample values or
  // unassigned numbers: the Pix key is the Banco Central's documentation
  // example, the IBAN's bank code 12345678 is unassigned, and the PayNow UEN,
  // PromptPay ID and VietQR account are all zeros.
  pix: {
    pixKey: "123e4567-e12b-12d1-a456-426655440000",
    name: "Fulano de Tal",
    city: "Brasilia",
    amount: "12.50",
    message: "Example payment",
  },
  sepa: {
    name: "Bloom Cafe Example",
    iban: "DE58 1234 5678 0123 4567 89",
    amount: "12.50",
    remittance: "Example invoice 1024",
  },
  paynow: {
    proxyType: "uen",
    proxy: "T00XX0000X",
    name: "Bloom Cafe Example",
    amount: "12.50",
    editable: false,
    reference: "EXAMPLE1024",
  },
  promptpay: { proxyType: "id", proxy: "0000000000000", amount: "120" },
  vietqr: {
    bankBin: "970436",
    accountType: "account",
    accountNumber: "0000000000",
    amount: "50000",
    message: "Example payment",
  },
  cashapp: { username: "$BloomAndLeafExample" },
  revolut: { username: "bloomandleafexample" },
  telegram: { username: "bloomandleafstudio" },
  signal: { phoneNumber: "+1 202 555 0142" },
  discord: { invite: "https://discord.gg/BloomLeafExample" },
  line: { username: "bloomandleaf-example" },
  bluesky: { handle: "bloomandleaf.bsky.social" },
  mastodon: { handle: "@bloomandleaf@mastodon.social" },
  twitch: { username: "bloomandleafstudio" },
  soundcloud: { username: "bloomandleaf-studio" },
  zoom: { meeting: "123 4567 8901" },
  "google-meet": { meeting: "abc-defg-hij" },
  waze: { location: "37.7955, -122.3937", navigate: true },
  litecoin: {
    address: "ltc1qexampleexampleexampleexampleexample0",
    label: "Bloom Café",
    message: "Example payment",
  },
  dogecoin: {
    address: "DTestDemoWa11etTestDemoWa11etTestD",
    label: "Bloom Café",
  },
  bitcoincash: {
    address: "qexampleexampleexampleexampleexampleexampl",
    label: "Bloom Café",
  },
  solana: {
    address: "DemoWa11etAddressForTheQRdxExamp1eDemo",
    label: "Bloom Café",
    message: "Example payment",
  },
  monero: {
    address:
      "4DemoWa11etAddressForTheQRdxExamp1eDemoWa11etAddressForTheQRdxExamp1eDemoWa11etAddressForTheQRd",
    label: "Bloom Café",
  },
  // Added 2026-11-22 (payments)
  mecard: {
    firstName: "Alex",
    lastName: "Morgan",
    phone: "+1 202 555 0142",
    email: "alex@example.com",
  },
  // SIX's own sample QR-IBAN and QR reference (QR-bill guidelines, Annex A).
  "swiss-qr-bill": {
    iban: "CH44 3199 9123 0008 8901 2",
    name: "Bloom Cafe Example",
    street: "Musterstrasse",
    buildingNumber: "1",
    postalCode: "8000",
    town: "Seldwyla",
    country: "CH",
    currency: "CHF",
    amount: "12.50",
    reference: "21 00000 00003 13947 14300 09017",
    message: "Example invoice 1024",
  },
  // Each standard's or chain's own published sample values.
  "czech-spd": {
    account: "CZ91 0600 0000 0000 0000 0123",
    amount: "450",
    message: "Platba za zbozi",
    variableSymbol: "1234567890",
  },
  swish: { payee: "123 118 11 89", amount: "100", message: "Fika for two" },
  khqr: { bakongId: "jonhsmith@nbcq", name: "Jonh Smith", currency: "KHR" },
  lightning: {
    request:
      "LNURL1DP68GURN8GHJ7UM9WFMXJCM99E3K7MF0V9CXJ0M385EKVCENXC6R2C35XVUKXEFCV5MKVV34X5EKZD3EV56NYD3HXQURZEPEXEJXXEPNXSCRVWFNV9NXZCN9XQ6XYEFHVGCXXCMYXYMNSERXFQ5FNS",
  },
  xrp: { address: "rGWrZyQqhTp9Xu7G5Pkayo7bXjH4k4QYpf", destinationTag: "276" },
  cardano: {
    address: "addr1vx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzers66hrl8",
    amount: "12.5",
  },
  tron: { address: "TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL" },
  ton: {
    address: "UQDYzZmfsrGzhObKJUw4gzdeIxEai3jAFbiGKGwxvxHinf4K",
    token: "TON",
    amount: "0.005",
    message: "hello",
  },
  stellar: {
    address: "GCALNQQBXAPZ2WIRSDDBMSTAKCUH5SG6U76YBFLQLIXJTF7FE5AX7AOO",
    token: "XLM",
    amount: "120.1234567",
    memo: "skdjfasf",
  },
  // Added 2026-11-22 (links)
  messenger: { username: "bloomandleafstudio" },
  viber: {
    phoneNumber: "+1 202 555 0142",
    message: "Hi! Is the studio open on Sunday?",
  },
  kakaotalk: { url: "https://pf.kakao.com/_BloomLeafExample" },
  zalo: { url: "https://zalo.me/1234567890123456789" },
  facetime: { contact: "+1 202 555 0142" },
  "microsoft-teams": {
    users: "hello@example.com",
    message: "Hi! Scanned your poster.",
  },
  webex: { url: "https://example.webex.com/meet/bloomandleaf" },
  calendly: { username: "bloomandleaf-example/30min" },
  "google-classroom": {
    url: "https://classroom.google.com/c/ExampleClass1234",
  },
  vk: { url: "https://vk.com/bloomandleafexample" },
  weibo: { url: "https://weibo.com/u/1234567890" },
  tumblr: { username: "bloomandleaf-example" },
  medium: { username: "@bloomandleafexample" },
  substack: { username: "bloomandleafexample" },
  github: { username: "bloomandleaf-example/garden-planner" },
  behance: { username: "bloomandleafexample" },
  dribbble: { username: "bloomandleafexample" },
  linktree: { username: "bloomandleafexample" },
  patreon: { username: "bloomandleafexample" },
  kofi: { username: "bloomandleafexample" },
  buymeacoffee: { username: "bloomandleafexample" },
  "apple-music": { url: "https://music.apple.com/us/album/example/1234567890" },
  "youtube-music": { url: "https://music.youtube.com/playlist?list=PLexample" },
  "apple-podcasts": {
    url: "https://podcasts.apple.com/us/podcast/bloom-and-leaf/id1234567890",
  },
  "amazon-music": { url: "https://music.amazon.com/albums/B0EXAMPLE1" },
  deezer: { url: "https://www.deezer.com/en/album/123456789" },
  tidal: { url: "https://tidal.com/browse/album/123456789" },
  bandcamp: { username: "bloomandleafexample" },
  "google-docs": {
    url: "https://docs.google.com/document/d/example-document-id/edit",
  },
  "google-sheets": {
    url: "https://docs.google.com/spreadsheets/d/example-sheet-id/edit",
  },
  "google-slides": {
    url: "https://docs.google.com/presentation/d/example-deck-id/edit",
  },
  "google-forms": { url: "https://forms.gle/ExampleForm123" },
  "microsoft-forms": { url: "https://forms.office.com/r/Example123" },
  notion: { url: "https://bloomandleaf.notion.site/Example-page" },
  canva: { url: "https://www.canva.com/design/DAExample123/view" },
  "app-store": { app: "id1234567890" },
  "google-play": { app: "com.example.bloomandleaf" },
  tripadvisor: {
    url: "https://www.tripadvisor.com/Restaurant_Review-g60713-d1234567-Reviews-Bloom_Cafe_Example-San_Francisco_California.html",
  },
  trustpilot: { website: "example.com", writeReview: true },
  yelp: { url: "https://www.yelp.com/biz/bloom-cafe-example-san-francisco" },
  airbnb: { url: "https://www.airbnb.com/rooms/12345678" },
  "booking-com": {
    url: "https://www.booking.com/hotel/us/bloom-inn-example.html",
  },
  // Added 2026-11-25
  "calendar-event": {
    title: "Spring tasting at Bloom Café",
    startDate: "2027-04-17",
    startTime: "18:00",
    endTime: "20:00",
    timeZone: "America/Los_Angeles",
    location: "Bloom Café, 1 Example St, San Francisco",
    description: "Six dishes from the new spring menu. Free entry.",
  },
  // Added 2026-12-21 (devices & security). The eSIM code is SGP.22's own
  // example, the 2FA secret the Key URI format's, the Matter device the
  // SDK's test device and the DPP key a P-256 test key: none sets up
  // anything real.
  esim: {
    smdpAddress: "SMDP.GSMA.COM",
    matchingId: "04386-AGYFT-A74Y8-3F815",
  },
  totp: {
    issuer: "Bloom Café",
    account: "alex@example.com",
    secret: "JBSWY3DPEHPK3PXP",
  },
  matter: {
    vendorId: "FFF1",
    productId: "8000",
    discriminator: "3840",
    passcode: "20202021",
    flow: "0",
    discoveryBle: true,
  },
  "wifi-dpp": {
    channels: "81/1",
    mac: "5254005828E5",
    info: "Bloom Cafe sensor 2",
    publicKey:
      "MDkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDIgADDmtXPzmajuzLOtw4R/LkHN3pM+HLlA91zaJlyxP56sc=",
  },
  "bluetooth-audio": {
    broadcastName: "Bloom Café TV",
    broadcastCode: "FilmFlicsA1",
  },
};

/** Fields that only pick a mode, so they don't count as entered content. */
const NEUTRAL_FIELDS = new Set([
  "type",
  "encryption",
  "source",
  "hidden",
  // Added 2026-11-11: choices and switches with a default
  "proxyType",
  "accountType",
  "editable",
  "navigate",
  // Added 2026-11-22 (payments)
  "currency",
  "country",
  "payableBy",
  "instant",
  "amountEditable",
  "messageEditable",
  "token",
  "network",
  // Added 2026-11-22 (links)
  "audioOnly",
  "writeReview",
  // Added 2026-11-25: how a calendar event's times are read
  "timeZone",
  // Added 2026-12-21 (devices & security): choices with a default
  "otpType",
  "algorithm",
  "digits",
  "period",
  "flow",
  "addressType",
]);

/** True when nobody has typed anything into this type's form yet. */
export function isContentEmpty(config: QRContentConfig | undefined): boolean {
  if (!config) return true;
  return Object.entries(config).every(
    ([key, value]) =>
      NEUTRAL_FIELDS.has(key) ||
      value === undefined ||
      value === "" ||
      value === false,
  );
}

/** True while the form still holds the example, unchanged. */
export function isExampleContent(
  type: ContentType,
  config: QRContentConfig | undefined,
): boolean {
  if (!config) return false;
  const example = CONTENT_EXAMPLES[type] as Record<string, unknown>;
  const current = config as unknown as Record<string, unknown>;
  return Object.entries(example).every(
    ([key, value]) => (current[key] ?? "") === value,
  );
}
