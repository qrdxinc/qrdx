// A sample code for each kind of content the scanner reads (the page's
// "What it reads" cells), encoded by the editor's own encoders, plus the
// sample in the idle viewfinder. tests/scanner/scan-samples.test.ts reads
// each one back with the scanner's parser and checks its kind.
import {
  encodePhone,
  encodeQRContent,
  encodeText,
  encodeUPI,
  encodeUrl,
  encodeVCard,
  encodeWifi,
} from "@/utils/qr-content-encoder";

export type ReadKind =
  | "links"
  | "wifi"
  | "contacts"
  | "events"
  | "locations"
  | "phone"
  | "payments"
  | "products"
  | "text";

export const READ_SAMPLES: Record<ReadKind, string> = {
  links: encodeUrl({ type: "url", url: "https://example.com/menu" }),
  wifi: encodeWifi({
    type: "wifi",
    ssid: "Guest",
    password: "welcome-2026",
    encryption: "WPA",
  }),
  contacts: encodeVCard({
    type: "vcard",
    firstName: "Ada",
    lastName: "Lovelace",
    phone: "+1 555 0100",
    email: "ada@example.com",
  }),
  events: encodeQRContent({
    type: "calendar-event",
    title: "Team lunch",
    startDate: "2027-01-15",
    startTime: "12:30",
    endTime: "13:30",
  }),
  locations: "geo:51.5007,-0.1246",
  phone: encodePhone({ type: "phone", phoneNumber: "+1 555 0100" }),
  payments: encodeUPI({ type: "upi", upiId: "shop@upi", name: "Example Shop" }),
  // A GS1 Digital Link: GS1's own example GTIN.
  products: "https://id.gs1.org/01/09506000134352",
  text: encodeText({ type: "text", text: "Hello from QRdx" }),
};

/** What the idle viewfinder's sample code holds: this page's own address. */
export const VIEWFINDER_SAMPLE_PATH = "/scan";
