import "server-only";

import { CANONICAL_ORIGIN } from "@repo/config";
import { docsZoneManifest } from "@/lib/docs-zone-manifest";
import {
  isFeatureAvailable,
  isPathAvailable,
} from "@/lib/feature-availability";
import { baseUrl } from "@/lib/metadata";
import { getPublishedVersion } from "@/lib/npm-version";
import cliPackage from "../../../../packages/cli/package.json";
import qrdxPackage from "../../../../packages/qrdx/package.json";
import { buildLlmsTxt, type LlmsDocsSection } from "./llms-txt";

/**
 * Without a docs site (DOCS_ZONE_URL unset) the docs URLs redirect to
 * qrdx.dev (next.config.ts), so llms.txt links the docs there, from their
 * home page.
 */
const DOCS_ON_QRDX: LlmsDocsSection[] = [
  {
    title: "",
    pages: [
      {
        title: "QRdx docs",
        url: "/docs",
        description:
          "Help articles, guides and the developer docs (REST API, MCP server, CLI, React library), on qrdx.dev",
      },
    ],
  },
];

/**
 * The /llms.txt (and /index.md) body for this deployment: the app, its API
 * and MCP server, and the docs (lib/agents/llms-txt.ts). qrdx.dev serves the
 * marketing site's own instead while the `agents` group is on
 * (@repo/next-config/site-zone).
 */
export async function llmsTxt(): Promise<string> {
  const [libraryVersion, cliVersion, docsZone] = await Promise.all([
    getPublishedVersion("qrdx"),
    getPublishedVersion("@qrdx/cli"),
    // The docs site's sections when DOCS_ZONE_URL is set (it serves the
    // docs then); null without it.
    docsZoneManifest(),
  ]);

  return buildLlmsTxt({
    origin: baseUrl,
    docsOrigin: docsZone ? baseUrl : new URL(CANONICAL_ORIGIN),
    offers: isFeatureAvailable,
    showsPath: isPathAvailable,
    docs: docsZone?.sections ?? DOCS_ON_QRDX,
    npm: {
      library: {
        name: "qrdx",
        repo: qrdxPackage.version,
        published: libraryVersion,
      },
      cli: {
        name: "@qrdx/cli",
        repo: cliPackage.version,
        published: cliVersion,
      },
    },
  });
}
