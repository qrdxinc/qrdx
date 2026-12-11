import { adminConsoleAddress } from "@repo/next-config/console-zone";
import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";
import { SkeletonProvider } from "@/components/clean/skeleton";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { env } from "@/env";
import { AdminFrame } from "./_components/admin-frame";
import { AdminSearch } from "./_components/admin-search";
import { getMenuCounts } from "./_lib/attention";
import { requireAdmin } from "./_lib/guard";

// No title here: a visitor's 404 carries this segment's metadata. Each page
// sets its title once the admin check passes (_lib/metadata.ts).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Each page calls requireAdmin() too: layouts are not re-rendered on client navigation.
  await requireAdmin();

  // Some support actions ask the admin to confirm it's them first. The
  // menu's counts stream in after the frame: the frame gets their promise,
  // not their numbers.
  return (
    <ConfirmIdentityProvider>
      <SkeletonProvider>
        <AdminFrame
          adminConsoleUrl={adminConsoleAddress({
            adminConsoleUrl: env.ADMIN_CONSOLE_URL,
            secret: env.CONSOLE_ZONE_KEY,
          })}
          consoleEnabled={Boolean(env.CONSOLE_ORIGIN)}
          counts={getMenuCounts()}
          search={
            <Suspense fallback={<div className="qad-search-slot" />}>
              <AdminSearch />
            </Suspense>
          }
        >
          {children}
        </AdminFrame>
      </SkeletonProvider>
    </ConfirmIdentityProvider>
  );
}
