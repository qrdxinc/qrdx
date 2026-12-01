// The footer's links to the chat bots' pages (/slack, /telegram, /discord),
// which the site serves where qrdx.dev has each bot set up. The footer
// drops links whose path is hidden (useAvailability), so every bot link
// must be one of its bot's gated paths (packages/availability/rules.ts).
// vitest.config.ts drops the real environment, so no bot is set up here.
import { describe, expect, it } from "vitest";
import { FOOTER_COLUMNS } from "@/config/navigation";
import {
  isFeatureAvailable,
  isPathAvailable,
} from "@/lib/feature-availability";

const BOTS = [
  { feature: "slackBot", path: "/slack" },
  { feature: "telegramBot", path: "/telegram" },
  { feature: "discordBot", path: "/discord" },
] as const;

describe("with no chat bot set up", () => {
  it("puts them in the footer only behind their feature", () => {
    const footer = FOOTER_COLUMNS.flatMap((column) =>
      column.links.map((link) => link.href),
    );
    for (const bot of BOTS) {
      expect(isFeatureAvailable(bot.feature), bot.feature).toBe(false);
      expect(footer).toContain(bot.path);
      expect(isPathAvailable(bot.path), bot.path).toBe(false);
    }
  });
});
