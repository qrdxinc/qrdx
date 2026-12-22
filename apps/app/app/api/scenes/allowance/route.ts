import { type NextRequest, NextResponse } from "next/server";
import { isMissingSchemaError } from "@/lib/community/tables";
import { handleError } from "@/lib/error-response";
import { can } from "@/lib/permissions";
import {
  getSceneAllowance,
  sceneSpend,
  spendPaused,
  unpaidPlan,
} from "@/lib/scenes/allowance";
import { offeredSceneCheck } from "@/lib/scenes/availability";
import { closedUntilReleased } from "@/lib/scenes/release-gate";
import type { SceneAllowanceResponse } from "@/lib/scenes/types";
import { getActiveWorkspace } from "@/lib/scope";
import { UnauthorizedError } from "@/types/errors";

const headers = { "Cache-Control": "private, no-store" };

const answer = (body: SceneAllowanceResponse) =>
  NextResponse.json<SceneAllowanceResponse>(body, { headers });

/**
 * Whether Generate is offered and paused, and this month's allowance for the
 * active workspace. Never 401: signed out is an answer.
 */
export async function GET(req: NextRequest) {
  closedUntilReleased();
  try {
    if (!(await offeredSceneCheck())) {
      return answer({
        available: false,
        paused: false,
        signedIn: false,
        allowance: null,
      });
    }
    let paused: boolean;
    try {
      paused = spendPaused(await sceneSpend(), 1);
    } catch (error) {
      if (!isMissingSchemaError(error)) throw error;
      return answer({
        available: false,
        paused: false,
        signedIn: false,
        allowance: null,
      });
    }
    let active: Awaited<ReturnType<typeof getActiveWorkspace>>;
    try {
      active = await getActiveWorkspace(req.headers);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        return answer({
          available: true,
          paused,
          signedIn: false,
          allowance: null,
        });
      }
      throw error;
    }
    const { scope, workspace } = active;
    const [allowance, unpaid] = await Promise.all([
      getSceneAllowance(scope),
      unpaidPlan(scope),
    ]);
    return answer({
      available: true,
      paused,
      signedIn: true,
      allowance: {
        ...allowance,
        workspace: { id: workspace.id, name: workspace.name },
        canGenerate: can(scope.role, "content.write"),
        unpaidPlan: unpaid,
      },
    });
  } catch (error) {
    return handleError(error, { route: "/api/scenes/allowance" });
  }
}
