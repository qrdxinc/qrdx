// A workspace's plan follows its owners and billing members (./plan.ts), so
// adding or removing a member, or changing a role, can change it with no
// billing event. The app hands over what to re-check when that happens
// (apps/app/lib/plans.ts registers it: codes frozen over a Free limit,
// apps/app/lib/freeze); ./server.ts calls it from the organization hooks.
// Nothing here can fail the member change: a listener's failure is logged.

type Listener = (organizationId: string) => Promise<void>;

const SLOT = Symbol.for("qrdx.workspacePlanChangeListeners");
interface Slot {
  [SLOT]?: Listener[];
}

const listeners = (): Listener[] => {
  const slot = globalThis as unknown as Slot;
  slot[SLOT] ??= [];
  return slot[SLOT];
};

/** Registers what to run after a member change in a workspace. */
export function registerWorkspacePlanChangeListener(listener: Listener): void {
  const all = listeners();
  if (!all.includes(listener)) all.push(listener);
}

/** For tests. */
export function clearWorkspacePlanChangeListeners(): void {
  listeners().length = 0;
}

/** Runs every listener for `organizationId`; failures are logged, never thrown. */
export async function notifyWorkspacePlanChange(
  organizationId: string | undefined
): Promise<void> {
  if (!organizationId) return;
  for (const listener of listeners()) {
    try {
      await listener(organizationId);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "workspace_plan_change.listener_failed",
          organizationId,
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }
}
