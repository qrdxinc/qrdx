// Built-in features whose code is in the repository but that no deployment
// offers yet, whatever its variables say. Turning one on is a deliberate
// code change, made when it's released. Pure and client-safe, like the
// rest of this package: the app's pages, routes and client code read the
// same switch the rules do.

/**
 * Generate on the 3D scenes page (apps/app/lib/scenes,
 * apps/app/components/scene/generate): a new scene from a description,
 * through the AI gateway. Off until it's released:
 * - the rule says no deployment offers it (rules.ts, `sceneGenerate`);
 * - the scenes page shows none of it and asks the server nothing about it;
 *   a share link to a generated scene (?gen=…) opens a built-in scene;
 * - every route under apps/app/app/api/scenes answers 404, exactly as a
 *   route that doesn't exist does: apps/app/next.config.ts rewrites them to
 *   a path nothing serves, and each handler answers 404 on its own first,
 *   before the session, the body, the database or the model
 *   (apps/app/lib/scenes/release-gate.ts);
 * - the account export leaves generated scenes out.
 * So nothing reads or writes the generated_scene table. Turn it on only
 * after that table's SQL is applied to the live database, with the plan
 * and legal copy that goes with it.
 */
export const SCENE_GENERATE_RELEASED: boolean = false;
