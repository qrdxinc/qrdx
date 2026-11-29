import "server-only";

import { database as db, qrCode } from "@repo/database";
import { eq } from "drizzle-orm";
import { logError } from "@/lib/log-error";

// Whether a code is frozen over a Free limit (qr_code.frozen_at), for the
// paths a visitor hits: short links, GS1 links, path aliases and hosted
// pages (app/q/[slug]/resolve.ts). Read apart from the code's own columns
// (lib/redirect/code.ts), so that a missing column, when the SQL hasn't
// been applied yet, or any other failure answers "not frozen": a freeze can
// never stop a redirect; at worst a scan is recorded as before. The
// failure is logged once.

let logged = false;

export async function isFrozenCode(id: string): Promise<boolean> {
  try {
    const [row] = await db
      .select({ frozenAt: qrCode.frozenAt })
      .from(qrCode)
      .where(eq(qrCode.id, id))
      .limit(1);
    return Boolean(row?.frozenAt);
  } catch (error) {
    if (!logged) {
      logged = true;
      logError(error as Error, { action: "freeze.read", codeId: id });
    }
    return false;
  }
}
