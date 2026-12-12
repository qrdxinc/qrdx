// The /mcp hero's story (components/sections/mcp): each scene's code must
// hold what its prompt asks for, read back as that kind of content, and
// grade Great with the engine's scan score, which the picture says it does.
import { getScanScore } from "qrdx";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MCP_PROMPTS } from "@/app/[lang]/(home)/mcp/content";
import { parseScan } from "@/components/scanner/parse";
import { MCP_STORY } from "@/components/sections/mcp/mcp-story-data";
import { QR_DEFAULTS } from "@/lib/qr-image-url";
import { installFakeDom } from "../../../../packages/qrdx/tests/support/fake-dom";

const KINDS = ["wifi", "contact", "url"];
const IN_PROMPT = [
  ["Guest", "welcome-2026"],
  ["Ada Lovelace", "#155dfc"],
  ["https://example.com/checkin/conf-2026", "high error correction"],
];

describe("the /mcp hero story", () => {
  let uninstall: () => void;
  beforeAll(() => {
    uninstall = installFakeDom();
  });
  afterAll(() => uninstall());

  it.each(MCP_STORY.map((scene, index) => [index, scene] as const))(
    "scene %i holds its prompt's content and scans Great",
    async (index, scene) => {
      const prompt = MCP_PROMPTS[scene.prompt]?.prompt ?? "";
      for (const part of IN_PROMPT[index] ?? []) expect(prompt).toContain(part);
      expect(parseScan(scene.value).kind).toBe(KINDS[index]);
      const { grade, score, checks } = await getScanScore({
        value: scene.value,
        size: 168,
        level: scene.level,
        margin: 2,
        fgColor: scene.fgColor,
        bgColor: "#ffffff",
        bodyPattern: QR_DEFAULTS.body,
        cornerEyePattern: QR_DEFAULTS.eye,
        cornerEyeDotPattern: QR_DEFAULTS.dot,
      });
      const failed = checks.filter((check) => !check.passed).map((c) => c.id);
      expect(grade, `score ${score} [${failed}]`).toBe("great");
    },
  );
});
