import { auth } from "@repo/auth/server";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDubClient, getDubIntegration } from "@/lib/integrations";
import { apiText, saidJson } from "@/lib/integrations-api-text";

const analyticsQuerySchema = z.object({
  event: z.enum(["clicks", "leads", "sales"]).default("clicks"),
  groupBy: z
    .enum(["timeseries", "countries", "devices", "browsers", "os"])
    .default("timeseries"),
  interval: z.enum(["24h", "7d", "30d", "90d"]).default("7d"),
  timezone: z.string().min(1).max(64).default("UTC"),
});

type RouteContext = {
  params: Promise<{ linkId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user?.id) {
      return await saidJson(401, undefined, "signedOut");
    }

    const integration = await getDubIntegration(session.user.id);

    if (integration?.status !== "active") {
      return await saidJson(404, undefined, "notConnected", { name: "Dub" });
    }

    const { linkId } = await context.params;
    if (!linkId || linkId.length > 200) {
      return await saidJson(400, undefined, "dubLinkRequired");
    }

    const { searchParams } = new URL(request.url);
    const validation = analyticsQuerySchema.safeParse({
      event: searchParams.get("event") || undefined,
      groupBy: searchParams.get("groupBy") || undefined,
      interval: searchParams.get("interval") || undefined,
      timezone: searchParams.get("timezone") || undefined,
    });

    if (!validation.success) {
      return NextResponse.json(
        {
          error: (await apiText())("invalidRequest"),
          details: validation.error.issues,
        },
        { status: 400 },
      );
    }

    const dubClient = getDubClient(integration.accessToken);
    const analytics = await dubClient.getAnalytics({
      linkId,
      ...validation.data,
    });

    return NextResponse.json({ analytics, meta: validation.data });
  } catch (error) {
    console.error("Error fetching Dub analytics:", error);
    return await saidJson(500, undefined, "dubAnalyticsFailed");
  }
}
