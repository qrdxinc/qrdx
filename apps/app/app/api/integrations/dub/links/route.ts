import { auth } from "@repo/auth/server";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDubClient, getDubIntegration } from "@/lib/integrations";
import { apiText, saidJson } from "@/lib/integrations-api-text";

const MAX_PAGE_SIZE = 100;

const httpUrlSchema = z.url({ protocol: /^https?$/ }).max(2048);
const linkIdSchema = z.string().min(1).max(200);

const createLinkSchema = z.object({
  url: httpUrlSchema,
  domain: z.string().min(1).max(253).optional(),
  key: z.string().min(1).max(190).optional(),
  expiresAt: z.string().max(64).optional(),
  title: z.string().min(1).max(500).optional(),
  description: z.string().min(1).max(2000).optional(),
  image: httpUrlSchema.optional(),
});

const updateLinkSchema = createLinkSchema.partial().extend({
  linkId: linkIdSchema,
});

function getBoundedInteger(
  value: string | null,
  fallback: number,
  max: number,
) {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.min(parsed, max);
}

async function getActiveDubClient() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user?.id) {
    return {
      error: await saidJson(401, undefined, "signedOut"),
    };
  }

  const integration = await getDubIntegration(session.user.id);

  if (integration?.status !== "active") {
    return {
      error: await saidJson(404, undefined, "notConnected", { name: "Dub" }),
    };
  }

  return {
    dubClient: getDubClient(integration.accessToken),
  };
}

/**
 * GET /api/integrations/dub/links
 * Fetch all Dub links for the authenticated user
 */
export async function GET(request: Request) {
  try {
    const clientResult = await getActiveDubClient();
    if ("error" in clientResult) return clientResult.error;

    // Parse query params
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.slice(0, 200) || undefined;
    const domain = searchParams.get("domain")?.slice(0, 253) || undefined;
    const page = getBoundedInteger(searchParams.get("page"), 1, 10_000);
    const pageSize = getBoundedInteger(
      searchParams.get("pageSize"),
      50,
      MAX_PAGE_SIZE,
    );

    // Fetch links from Dub API
    const links = await clientResult.dubClient.getLinks({
      search,
      domain,
      page,
      pageSize,
    });

    return NextResponse.json({
      links,
      meta: {
        page,
        pageSize,
        hasMore: links.length === pageSize,
      },
    });
  } catch (error) {
    console.error("Error fetching Dub links:", error);
    return await saidJson(500, undefined, "dubLinksFailed");
  }
}

export async function POST(request: Request) {
  try {
    const clientResult = await getActiveDubClient();
    if ("error" in clientResult) return clientResult.error;

    const body = await request.json().catch(() => null);
    const validation = createLinkSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: (await apiText())("dubLinkInvalid"),
          details: validation.error.issues,
        },
        { status: 400 },
      );
    }

    const link = await clientResult.dubClient.createLink(validation.data);
    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    console.error("Error creating Dub link:", error);
    return await saidJson(500, undefined, "dubCreateFailed");
  }
}

export async function PATCH(request: Request) {
  try {
    const clientResult = await getActiveDubClient();
    if ("error" in clientResult) return clientResult.error;

    const body = await request.json().catch(() => null);
    const validation = updateLinkSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: (await apiText())("dubLinkInvalid"),
          details: validation.error.issues,
        },
        { status: 400 },
      );
    }

    const { linkId, ...data } = validation.data;
    const link = await clientResult.dubClient.updateLink(linkId, data);
    return NextResponse.json({ link });
  } catch (error) {
    console.error("Error updating Dub link:", error);
    return await saidJson(500, undefined, "dubUpdateFailed");
  }
}

export async function DELETE(request: Request) {
  try {
    const clientResult = await getActiveDubClient();
    if ("error" in clientResult) return clientResult.error;

    const { searchParams } = new URL(request.url);
    const linkId = linkIdSchema.safeParse(searchParams.get("linkId")).data;

    if (!linkId) {
      return await saidJson(400, undefined, "dubLinkRequired");
    }

    const link = await clientResult.dubClient.updateLink(linkId, {
      archived: true,
    });
    return NextResponse.json({ link });
  } catch (error) {
    console.error("Error archiving Dub link:", error);
    return await saidJson(500, undefined, "dubArchiveFailed");
  }
}
