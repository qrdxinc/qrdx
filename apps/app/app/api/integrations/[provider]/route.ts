import { auth } from "@repo/auth/server";
import { database as db, integration } from "@repo/database";
import {
  getIntegrationRegistry,
  initializeIntegrations,
} from "@repo/integrations";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import {
  connectLimiter,
  revokeStoredToken,
} from "@/lib/connected-accounts/server";
import { connectConfirmationNeeded } from "@/lib/data-connections/connect-confirmation";
import { cleanupDataConnection } from "@/lib/data-connections/server";
import { HttpError } from "@/lib/error-response";
import {
  createIntegrationAuthUrl,
  isOAuthConfigured,
} from "@/lib/integration-oauth";
import { apiText, saidJson } from "@/lib/integrations-api-text";
import { enforceRateLimits } from "@/lib/request-guards";

// Initialize integrations on module load
initializeIntegrations();

type RouteContext = {
  params: Promise<{ provider: string }>;
};

// GET - Check if user has integration connected OR initiate OAuth
export async function GET(request: Request, context: RouteContext) {
  const { provider } = await context.params;
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return await saidJson(401, undefined, "signedOut");
    }

    // Check if integration exists in registry
    const registry = getIntegrationRegistry();
    const integrationDef = registry.get(provider);

    if (!integrationDef) {
      return await saidJson(404, undefined, "unknownIntegration");
    }

    // If action is "connect", initiate OAuth flow
    if (action === "connect") {
      if (!isOAuthConfigured(provider)) {
        return await saidJson(503, undefined, "notConfigured", {
          name: integrationDef.name,
        });
      }

      // A tool QRdx sends data to asks "Confirm it's you" first
      // (lib/data-connections/connect-confirmation.ts).
      if (await connectConfirmationNeeded(provider, session.user.id)) {
        return await saidJson(403, "CONFIRMATION_REQUIRED", "confirmFirst");
      }

      try {
        await enforceRateLimits([
          {
            limiter: connectLimiter,
            key: `integrations:oauth:${session.user.id}`,
          },
        ]);
      } catch (error) {
        if (error instanceof HttpError) {
          return await saidJson(
            429,
            undefined,
            "rateLimited",
            undefined,
            error.headers,
          );
        }
        throw error;
      }

      try {
        // Optional same-site path to come back to (validated when stored)
        const authUrl = await createIntegrationAuthUrl(provider, {
          returnTo: searchParams.get("returnTo"),
        });
        return NextResponse.json({ url: authUrl });
      } catch (error) {
        console.error(`Failed to initiate OAuth for ${provider}:`, error);
        return await saidJson(500, undefined, "connectFailed", {
          name: integrationDef.name,
        });
      }
    }

    // Otherwise, return connection status
    const existingIntegration = await db
      .select()
      .from(integration)
      .where(
        and(
          eq(integration.userId, session.user.id),
          eq(integration.provider, provider),
        ),
      )
      .limit(1);

    return NextResponse.json({
      connected: existingIntegration.length > 0,
      connectedAt: existingIntegration[0]?.createdAt,
      metadata: existingIntegration[0]?.metadata,
      status: existingIntegration[0]?.status,
    });
  } catch (error) {
    console.error(`Error fetching ${provider} integration:`, error);
    return await saidJson(500, undefined, "statusFailed");
  }
}

// DELETE - Disconnect integration
export async function DELETE(_request: Request, context: RouteContext) {
  const { provider } = await context.params;

  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return await saidJson(401, undefined, "signedOut");
    }

    // Check if integration exists in registry
    const registry = getIntegrationRegistry();
    const integrationDef = registry.get(provider);

    if (!integrationDef) {
      return await saidJson(404, undefined, "unknownIntegration");
    }

    // Revoke at the provider where its API allows it, then delete the row
    await revokeStoredToken(session.user.id, provider);
    await cleanupDataConnection(session.user.id, provider);
    await db
      .delete(integration)
      .where(
        and(
          eq(integration.userId, session.user.id),
          eq(integration.provider, provider),
        ),
      );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(`Error disconnecting ${provider}:`, error);
    return NextResponse.json(
      {
        message: (await apiText())("disconnectFailed", {
          name: getIntegrationRegistry().get(provider)?.name ?? provider,
        }),
      },
      { status: 500 },
    );
  }
}
