import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrdx";
import { QR_DEFAULTS } from "@/lib/qr-image-url";
import { McpStory } from "./mcp-story";
import { MCP_STORY, MCP_STORY_TOOL } from "./mcp-story-data";

/**
 * The /mcp hero's picture on the server: the three scenes' prompts (in the
 * page's language) and their codes, drawn here once by the engine, so the
 * browser only uncovers them.
 */
export function McpHeroStory({ prompts }: { prompts: string[] }) {
  const t = useTranslations("mcp.story");
  const parts = MCP_STORY.map((scene) => ({
    prompt: prompts[scene.prompt] ?? "",
    card: scene.prompt,
    args: scene.args,
    code: (
      <QRCodeSVG
        aria-hidden="true"
        bgColor="#ffffff"
        bodyPattern={QR_DEFAULTS.body}
        cornerEyeDotPattern={QR_DEFAULTS.dot}
        cornerEyePattern={QR_DEFAULTS.eye}
        fgColor={scene.fgColor}
        level={scene.level}
        margin={2}
        size={168}
        value={scene.value}
      />
    ),
  }));
  return (
    <McpStory
      labels={{
        tool: MCP_STORY_TOOL,
        window: t("window"),
        connected: t("connected"),
        calling: t("calling"),
        called: t("called"),
        score: t("score"),
        files: t("files"),
        label: t("label", { tool: MCP_STORY_TOOL }),
      }}
      parts={parts}
    />
  );
}
