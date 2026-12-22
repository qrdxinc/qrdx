// The dynamic-code tools' annotations. A dynamic code is a public short
// link that sends whoever scans it to someone else's website, so the tools
// that make one or repoint one are open-world (OpenAI's plugin scan flagged
// openWorldHint: false on both); the ones that only read QRdx's own data
// aren't.
import type { McpServer } from "@modelcontextprotocol/server";
import { describe, expect, it } from "vitest";
import { registerCodeTools } from "@/app/api/mcp/codes";

type Annotations = {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  openWorldHint?: boolean;
};

function registeredAnnotations(): Record<string, Annotations> {
  const tools: Record<string, Annotations> = {};
  const server = {
    registerTool: (name: string, definition: { annotations?: Annotations }) => {
      tools[name] = definition.annotations ?? {};
    },
  } as unknown as McpServer;
  registerCodeTools(server);
  return tools;
}

describe("dynamic-code tool annotations", () => {
  const tools = registeredAnnotations();

  it("marks the tools that make or repoint a public link as open-world", () => {
    expect(tools.create_dynamic_code).toMatchObject({
      readOnlyHint: false,
      openWorldHint: true,
    });
    expect(tools.update_code_destination).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: true,
    });
  });

  it("keeps the read-only tools closed-world", () => {
    expect(tools.list_codes).toMatchObject({
      readOnlyHint: true,
      openWorldHint: false,
    });
    expect(tools.get_code_stats).toMatchObject({
      readOnlyHint: true,
      openWorldHint: false,
    });
    expect(tools.get_brand_kit).toMatchObject({
      readOnlyHint: true,
      openWorldHint: false,
    });
  });
});
