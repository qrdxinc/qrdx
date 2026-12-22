import type { NextRequest } from "next/server";
import { requireApiToken } from "@/app/api/v1/codes/_lib/api";
import { themesPreflight, withThemesCors } from "@/app/api/v1/themes/_lib/cors";
import { withApiUsage } from "@/lib/analytics/usage";
import { withApiQuotaHeaders } from "@/lib/api-quota";
import { loadBrandPolicy } from "@/lib/brand-kit/enforce";
import { ensureOwnWorkspaceFor, findWorkspaceById } from "@/lib/workspaces";

/**
 * GET /v1/brand-kit: the workspace Brand Kit pipelines should stay inside.
 * API keys read their workspace; OAuth tokens read the person's own workspace.
 */
const handleGET = withApiQuotaHeaders(async (req: NextRequest) => {
  const auth = await requireApiToken(req, "themes:read");
  if (auth.error) return auth.error;

  const organizationId =
    auth.tokenData.organizationId ??
    (await ensureOwnWorkspaceFor(auth.tokenData.userId)).id;
  const workspace = await findWorkspaceById(
    auth.tokenData.userId,
    organizationId,
  );
  const policy = await loadBrandPolicy({
    organizationId,
    role: workspace?.role ?? "member",
  });

  return Response.json({
    data: {
      colors: policy.colors,
      logos: policy.logos.map((logo) => ({
        id: logo.id,
        name: logo.name,
        dataUrl: logo.dataUrl,
      })),
      fonts: policy.fonts,
      frames: policy.frames,
      defaultFrame: policy.defaultFrame,
      lockDesign: policy.lockDesign,
      locked: policy.locked,
      minScanScore: policy.minScanScore,
      scanScoreMode: policy.scanScoreMode,
    },
  });
});

export const GET = withApiUsage("brand-kit", withThemesCors(handleGET));
export const OPTIONS = themesPreflight;
