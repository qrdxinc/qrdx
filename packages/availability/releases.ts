// Built-in features whose code is in the repository but that no deployment
// offers yet, whatever its variables say. Turning one on is a deliberate
// code change, made when it's released. Pure and client-safe, like the
// rest of this package: the app's pages, routes and client code read the
// same switch the rules do.

/**
 * Generate on the 3D scenes page (apps/app/lib/scenes,
 * apps/app/components/scene/generate): a new scene from a description,
 * through the AI gateway. Released: on wherever the gateway key is set,
 * unless SCENE_GENERATE_ENABLED says "0" or "false" (rules.ts,
 * `sceneGenerate`). It reads and writes the generated_scene table, so the
 * table's SQL is applied to a database before this code runs against it.
 *
 * Setting this back to false is the rollback, and it still holds everywhere
 * (apps/app/tests/scenes/generate-off.test.ts and its neighbours check it
 * with the switch forced off):
 * - the rule says no deployment offers it, whatever its variables say;
 * - the scenes page shows none of it and asks the server nothing about it;
 *   a share link to a generated scene (?gen=…) opens a built-in scene;
 * - every route under apps/app/app/api/scenes answers 404, exactly as a
 *   route that doesn't exist does: apps/app/next.config.ts rewrites them to
 *   a path nothing serves, and each handler answers 404 on its own first,
 *   before the session, the body, the database or the model
 *   (apps/app/lib/scenes/release-gate.ts);
 * - the account export leaves generated scenes out.
 * The plan copy and the AI Features page's Generate text went out with it.
 */
export const SCENE_GENERATE_RELEASED: boolean = true;
