import { getDynamicCodeUsage } from "@/components/code-builder/actions";
import {
  crossOriginRead,
  isSameOriginRead,
  jsonResponse,
} from "@/lib/widget-routes/server";

/**
 * Dynamic codes against the signed-in account's cap, for the Dynamic toggle
 * after it saves a code (components/editor/dynamic-link-toggle.tsx). Public
 * widgets can't call this app's server actions, so they GET this instead.
 * `{ codes: { used, limit } }` on a capped plan, `{ codes: null }` when
 * signed out, unlimited, or the count couldn't be read.
 */
export async function GET(req: Request) {
  if (!isSameOriginRead(req)) return crossOriginRead();
  return jsonResponse({ codes: await getDynamicCodeUsage() });
}
