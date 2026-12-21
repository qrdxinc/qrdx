import "server-only";

import { qrCode } from "@repo/database";

/**
 * Columns /q/<slug> loads for the redirect pipeline (lifecycle → routing).
 * Add a column here when lifecycle.ts or routing.ts needs it.
 */
export const redirectCodeColumns = {
  id: qrCode.id,
  slug: qrCode.slug,
  kind: qrCode.kind,
  destinationUrl: qrCode.destinationUrl,
  domainId: qrCode.domainId,
  isActive: qrCode.isActive,
  archivedAt: qrCode.archivedAt,
  deletedAt: qrCode.deletedAt,
  scanCount: qrCode.scanCount,
  passwordHash: qrCode.passwordHash,
  startsAt: qrCode.startsAt,
  expiresAt: qrCode.expiresAt,
  scanLimit: qrCode.scanLimit,
  pausedAt: qrCode.pausedAt,
  fallbackUrl: qrCode.fallbackUrl,
  routing: qrCode.routing,
  utm: qrCode.utm,
  pixels: qrCode.pixels,
  // The owner's plan, read only when the code asks for precise location
  // (lib/scan-location/server.ts canAskPreciseLocation).
  userId: qrCode.userId,
  organizationId: qrCode.organizationId,
};

// `linkPreview` isn't among the columns: only link-preview bots need it, so
// they read it in a query of their own (lib/link-preview/server.ts), and no
// scan depends on the column existing.
// `frozenAt` isn't among the columns: a code frozen over a Free limit
// (lib/freeze) redirects and records its scans like any other, so the paths
// a visitor hits never read it. Optional here, so a row built without it is
// simply not frozen.
export type RedirectCode = Pick<
  typeof qrCode.$inferSelect,
  keyof typeof redirectCodeColumns
> & { frozenAt?: Date | null };

export type Awaitable<T> = T | Promise<T>;
