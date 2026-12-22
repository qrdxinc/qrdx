import "server-only";

import { SCENE_GENERATE_RELEASED } from "@repo/availability/releases";
import { notFound } from "next/navigation";

// Generate's routes (app/api/scenes/**) until it's released
// (SCENE_GENERATE_RELEASED, packages/availability/releases.ts). next.config.ts
// already rewrites them to a path nothing serves, so a request never gets
// here; each one still calls this first, outside its error handling, so it
// answers 404 on its own too, before the session, the body, the rate
// limits, the database or the model. Nothing reads or writes
// generated_scene while it's off.

/** Ends the request with a 404 while Generate isn't released. */
export function closedUntilReleased(): void {
  if (!SCENE_GENERATE_RELEASED) notFound();
}
