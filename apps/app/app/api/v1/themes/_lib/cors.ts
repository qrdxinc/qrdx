// Saved themes are read from browser apps too: the Adobe Express add-on
// (plugins/adobe-express) calls GET /v1/themes from its panel with the
// user's own API key in the Authorization header. No cookie is involved
// (`*` never lets a browser send one), so any origin may read the answer;
// the key is what grants access. Errors carry the headers too, so the add-on
// can tell a wrong key (401) or a failure on our side (500) from a network
// failure: a handler that throws is answered here, logged, with the headers.

import { handleError } from "@/lib/error-response";

export const THEMES_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  // A `*` here doesn't cover Authorization (Fetch standard), so it's named
  "Access-Control-Allow-Headers": "Authorization, Accept, Content-Type",
  "Access-Control-Max-Age": "86400",
};

/** `handler`'s response, with the CORS headers added. */
export function withThemesCors<R extends Request, A extends unknown[]>(
  handler: (req: R, ...rest: A) => Promise<Response>,
): (req: R, ...rest: A) => Promise<Response> {
  return async (req, ...rest) => {
    let response: Response;
    try {
      response = await handler(req, ...rest);
    } catch (error) {
      response = handleError(error, { route: new URL(req.url).pathname });
    }
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(THEMES_CORS)) {
      headers.set(key, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}

/** OPTIONS: the preflight a browser sends before a request with a key. */
export function themesPreflight(): Response {
  return new Response(null, { status: 204, headers: THEMES_CORS });
}
