import { database as db, qrPreset } from "@repo/database";
import type { NextRequest } from "next/server";
import { requireApiToken } from "@/app/api/v1/codes/_lib/api";
import { withApiUsage } from "@/lib/analytics/usage";
import { withApiQuotaHeaders } from "@/lib/api-quota";
import { withTemplateAsFrame } from "@/lib/qr-design/legacy-template";
import { themesPreflight, withThemesCors } from "./_lib/cors";
import { themesWhere } from "./_lib/scope";

const handleGET = withApiQuotaHeaders(async (req: NextRequest) => {
  const auth = await requireApiToken(req, "themes:read");
  if (auth.error) return auth.error;

  const themes = await db
    .select({
      id: qrPreset.id,
      name: qrPreset.name,
      style: qrPreset.style,
      createdAt: qrPreset.createdAt,
      updatedAt: qrPreset.updatedAt,
    })
    .from(qrPreset)
    .where(themesWhere(auth.tokenData));

  // A theme saved with a template reads as its frame
  return Response.json({
    data: themes.map((theme) => ({
      ...theme,
      style: withTemplateAsFrame(theme.style),
    })),
  });
});

// Counted with the API's requests (lib/analytics/usage.ts); readable from
// browser apps (_lib/cors.ts).
export const GET = withApiUsage("themes", withThemesCors(handleGET));

export const OPTIONS = themesPreflight;
