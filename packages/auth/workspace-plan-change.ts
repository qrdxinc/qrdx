// A workspace's plan follows its owners and billing members (./plan.ts), so
// adding or removing a member, or changing a role, can change it with no
// billing event. The app hands over what to re-check when that happens
// (apps/app/lib/plans.ts registers it: codes frozen over a Free limit,
// apps/app/lib/freeze); ./server.ts calls it from the organization hooks,
// the app around a member leaving and around an account's deletion (the
// plugin's leave endpoint fires no member hook).
//
// Two phases: `before` runs before the change (the app snapshots the plan
// the workspace resolves to), `after` once it's saved (the app compares and
// acts). Nothing here can fail the member change: a listener's failure is
// logged.

type Listener = (organizationId: string) => Promise<void>;

export interface WorkspacePlanChangeListener {
  /** Before the member change is saved */
  before?: Listener;
  /** After it is saved */
  after: Listener;
}

const SLOT = Symbol.for("qrdx.workspacePlanChangeListeners");
interface Slot {
  [SLOT]?: WorkspacePlanChangeListener[];
}

const listeners = (): WorkspacePlanChangeListener[] => {
  const slot = globalThis as unknown as Slot;
  slot[SLOT] ??= [];
  return slot[SLOT];
};

/** Registers what to run around a member change in a workspace (a function runs after it). */
export function registerWorkspacePlanChangeListener(
  listener: Listener | WorkspacePlanChangeListener
): void {
  const entry = typeof listener === "function" ? { after: listener } : listener;
  const all = listeners();
  if (
    !all.some(
      (other) => other.after === entry.after && other.before === entry.before
    )
  ) {
    all.push(entry);
  }
}

/** For tests. */
export function clearWorkspacePlanChangeListeners(): void {
  listeners().length = 0;
}

async function run(
  phase: "before" | "after",
  organizationId: string | undefined
): Promise<void> {
  if (!organizationId) return;
  for (const listener of listeners()) {
    const fn = listener[phase];
    if (!fn) continue;
    try {
      await fn(organizationId);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: `workspace_plan_change.${phase}_listener_failed`,
          organizationId,
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }
}

/** Runs every listener's `before` for `organizationId`; failures are logged, never thrown. */
export function beforeWorkspacePlanChange(
  organizationId: string | undefined
): Promise<void> {
  return run("before", organizationId);
}

/** Runs every listener's `after` for `organizationId`; failures are logged, never thrown. */
export function notifyWorkspacePlanChange(
  organizationId: string | undefined
): Promise<void> {
  return run("after", organizationId);
}
