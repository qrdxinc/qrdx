import { createPlaygroundDynamicPage } from "@/actions/landing-pages";
import { actionRoute } from "@/lib/widget-routes/server";

/**
 * The Dynamic toggle's hosted page for a non-URL Playground type
 * (components/editor/dynamic-link-toggle.tsx). Runs
 * createPlaygroundDynamicPage, so the session, plan limits (dynamic codes
 * and hosted pages) and audit record are the action's.
 */
export function POST(req: Request) {
  const locale = new URL(req.url).searchParams.get("locale") ?? undefined;
  return actionRoute(
    req,
    (body) =>
      createPlaygroundDynamicPage(
        body as Parameters<typeof createPlaygroundDynamicPage>[0],
        locale,
      ),
    { created: true },
  );
}
