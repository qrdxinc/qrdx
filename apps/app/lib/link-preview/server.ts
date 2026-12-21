import "server-only";

import { database as db, qrCode } from "@repo/database";
import { eq } from "drizzle-orm";
import { type LinkPreview, parseLinkPreview } from "./shared";

// The link preview's own read, for link-preview bots only
// (app/q/[slug]/resolve.ts). The query every scan runs
// (lib/redirect/code.ts redirectCodeColumns) never selects link_preview, so a
// database without the column (the SQL not applied yet) keeps redirecting
// people exactly as before; here, a bot then gets the redirect too.

/** Postgres's undefined_column (42703), however deeply the driver wraps it. */
function isMissingColumn(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if ((current as { code?: unknown }).code === "42703") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

let missingWarned = false;

/**
 * A code's link preview, or null when it has none, when the column doesn't
 * exist yet, or when the read fails: the bot then gets what everyone gets.
 */
export async function loadLinkPreview(
  codeId: string,
): Promise<LinkPreview | null> {
  try {
    const [row] = await db
      .select({ linkPreview: qrCode.linkPreview })
      .from(qrCode)
      .where(eq(qrCode.id, codeId))
      .limit(1);
    return parseLinkPreview(row?.linkPreview);
  } catch (error) {
    if (isMissingColumn(error)) {
      if (!missingWarned) {
        missingWarned = true;
        console.warn(
          "Link previews: qr_code.link_preview doesn't exist yet (update the database schema). Preview bots get the redirect until it does.",
        );
      }
    } else {
      console.error("Link preview lookup failed:", error);
    }
    return null;
  }
}
