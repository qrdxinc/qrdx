// The /mcp hero's story: three of the page's own prompts (MCP_PROMPTS), the
// design_qr call an assistant makes for each, and the code it gets back,
// encoded by the editor's own encoders. tests/sections/mcp-story.test.ts
// checks that each code reads back as its value and that its scan score is
// Great, the grade the picture shows.
import {
  encodeUrl,
  encodeVCard,
  encodeWifi,
} from "@/utils/qr-content-encoder";

export interface McpStoryScene {
  /** Index into MCP_PROMPTS. */
  prompt: number;
  /** The design_qr arguments, as the call row shows them. */
  args: string;
  /** What the code encodes. */
  value: string;
  fgColor: string;
  level: "L" | "M" | "Q" | "H";
}

export const MCP_STORY_TOOL = "design_qr";

export const MCP_STORY: readonly McpStoryScene[] = [
  {
    // "Guest Wi-Fi card"
    prompt: 1,
    args: 'content: { type: "wifi", ssid: "Guest", encryption: "WPA" }',
    value: encodeWifi({
      type: "wifi",
      ssid: "Guest",
      password: "welcome-2026",
      encryption: "WPA",
    }),
    fgColor: "#0b0b0c",
    level: "Q",
  },
  {
    // "Business card"
    prompt: 2,
    args: 'content: { type: "vcard", firstName: "Ada" }, style: { fgColor: "#155dfc", level: "L" }',
    value: encodeVCard({
      type: "vcard",
      firstName: "Ada",
      lastName: "Lovelace",
      organization: "Example Inc",
      phone: "+1 555 0100",
      email: "ada@example.com",
      note: "CTO",
    }),
    fgColor: "#155dfc",
    // A whole vCard is a dense code: at Q or M it fails the small-print
    // reads and scores only OK; at L it's Great.
    level: "L",
  },
  {
    // "Event check-in"
    prompt: 3,
    args: 'content: { type: "url", url: "https://example.com/checkin/conf-2026" }, style: { level: "H" }',
    value: encodeUrl({
      type: "url",
      url: "https://example.com/checkin/conf-2026",
    }),
    fgColor: "#0b0b0c",
    level: "H",
  },
];
