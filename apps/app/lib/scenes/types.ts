import type { Plan } from "@/lib/pricing";
import type { SceneAllowance } from "@/lib/scenes/allowance";

// The scenes routes' answers, for the page (types only, client-safe).

export type { SceneAllowance } from "@/lib/scenes/allowance";
export type {
  GeneratedSceneView,
  SceneGenerateResult,
} from "@/lib/scenes/generate-run";
export type { SceneList, SceneListItem } from "@/lib/scenes/scenes";

/** GET /api/scenes/allowance */
export interface SceneAllowanceResponse {
  /** Generate is offered on this server (key, switch, scan check, table) */
  available: boolean;
  /** The month's spend cap is reached: Generate is paused until the 1st */
  paused: boolean;
  signedIn: boolean;
  allowance:
    | (SceneAllowance & {
        workspace: { id: string; name: string };
        /** The person's role may generate (owners, admins and members) */
        canGenerate: boolean;
        /**
         * The plan a running trial gives the workspace, which Generate
         * doesn't use until the trial's first payment; null when none. A
         * Pro preview isn't a trial (no payment is coming): null.
         */
        unpaidPlan: Plan | null;
      })
    | null;
}
