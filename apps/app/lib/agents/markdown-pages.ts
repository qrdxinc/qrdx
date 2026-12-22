// /mcp as Markdown for agents (/mcp.md), built from the same data as the
// page, so it can't say something else. /pricing.md is the marketing site's.
import {
  MCP_FAQS,
  MCP_INTRO,
  MCP_STEPS,
  MCP_TOOLS,
} from "@/app/[lang]/(home)/mcp/content";
import {
  claudeCodeCommand,
  claudeConnectorUrl,
  cursorInstallUrl,
  mcpConfigSnippets,
  mcpServerUrl,
  vscodeInstallRedirectUrl,
} from "@/lib/mcp-clients";
import { fillFacts } from "@/lib/product-facts";
import { mcpServerCardUrl } from "./hosts";

interface Faq {
  question: string;
  answer: unknown;
}

/** The questions with a text answer, as Markdown headings and paragraphs. */
const faqSection = (faqs: Faq[]) =>
  faqs
    .filter(
      (faq): faq is { question: string; answer: string } =>
        typeof faq.answer === "string",
    )
    .map((faq) => `### ${faq.question}\n\n${fillFacts(faq.answer)}`)
    .join("\n\n");

/** /mcp as Markdown: the endpoint, how to connect each app, tools and FAQ. */
export function mcpMarkdown(origin: URL): string {
  const abs = (path: string) => new URL(path, origin).toString();
  const url = mcpServerUrl(origin);
  const snippets = mcpConfigSnippets(url);
  const json = (code: string) => `\`\`\`json\n${code}\n\`\`\``;

  const connect = [
    `### Claude (claude.ai and Claude Desktop)\n\nOpen [Add custom connector with QRdx filled in](${claudeConnectorUrl(url)}), or go to Customize → Connectors → Add custom connector, name it QRdx and paste \`${url}\`. Leave the OAuth fields empty, click Add, then turn QRdx on from a chat's tools menu. Free plans can add one custom connector; on Team and Enterprise plans an owner adds it.`,
    `### Claude Code\n\n\`\`\`bash\n${claudeCodeCommand(url)}\n\`\`\``,
    `### Cursor\n\n[Add to Cursor](${cursorInstallUrl(url)}) (opens Cursor's install prompt), or add this to \`${snippets.cursor.file}\`:\n\n${json(snippets.cursor.code)}`,
    `### VS Code (GitHub Copilot)\n\n[Install in VS Code](${vscodeInstallRedirectUrl(url)}), or add this to \`${snippets.vscode.file}\`, then use Copilot Chat in agent mode:\n\n${json(snippets.vscode.code)}`,
    `### ChatGPT\n\nAt https://chatgpt.com/plugins, click + and choose Add custom MCP server. Name it QRdx, enter \`${url}\` as the URL, choose no authentication, accept the warning and create it. Then type @ in a new chat and pick QRdx. Your ChatGPT plan and workspace settings decide whether custom MCP servers are allowed.`,
    `### Devin Desktop (formerly Windsurf)\n\nAdd this to \`${snippets.windsurf.file}\`, then refresh the MCP servers:\n\n${json(snippets.windsurf.code)}`,
    `### Any other MCP app\n\nAdd a remote server with the URL \`${url}\` (Streamable HTTP, no authentication). Apps that only run local servers can bridge it with mcp-remote (needs Node.js):\n\n${json(snippets.bridge.code)}`,
  ].join("\n\n");

  return `${[
    "# QRdx MCP server",
    `> ${MCP_INTRO}`,
    [
      `- Endpoint: \`${url}\` (Streamable HTTP)`,
      "- No account or API key for designing, rendering and the community. create_dynamic_code, update_code_destination, get_code_stats, list_codes and get_brand_kit act on the person's own QRdx workspace: they're listed to everyone, and the first call asks the person to sign in to QRdx (OAuth; new accounts sign up there). Only create_dynamic_code, update_code_destination, save_template and save_barcode write (a dynamic code, a theme or a barcode), and generate_ai_art uses the key's workspace's monthly AI art images; the server keeps no other data. save_template, save_barcode and generate_ai_art are listed only to connections that send an API key (`Authorization: Bearer qrdx_…`).",
      `- Connect page: ${abs("/mcp")}`,
      `- Docs: ${abs("/docs/developers/mcp")}`,
      `- Server card: ${mcpServerCardUrl(origin)}`,
    ].join("\n"),
    "## How it works",
    MCP_STEPS.map(
      (step, index) => `${index + 1}. **${step.title}.** ${step.body}`,
    ).join("\n"),
    "## Connect your app",
    connect,
    "## Tools",
    MCP_TOOLS.map(
      (tool) =>
        `- \`${tool.name}\` (${tool.title}${tool.needsKey ? ", needs an API key" : tool.needsSignIn ? ", needs sign-in" : ", no key"}): ${tool.description}`,
    ).join("\n"),
    "## FAQ",
    faqSection(MCP_FAQS),
  ].join("\n\n")}\n`;
}
