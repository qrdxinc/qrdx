import { appOrigin } from "@repo/config/origins";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { ArrowDown2, Brush2, FolderAdd } from "iconsax-reactjs";
import Link from "next/link";
import { SkeletonProvider } from "@/components/clean/skeleton";
import { CommunityScanRule } from "@/components/community/community-scan-rule";
import { CommunityShell } from "@/components/community/community-shell";
import { visibleTabs } from "@/components/community/community-views";
import { fieldRows, qrModules } from "@/components/community/header-field";
import { HeaderFieldArt } from "@/components/community/header-field-art";
import { readsDatabaseWhileRendering } from "@/lib/build-without-database";
import { hasCollections, hasKits, hasTemplates } from "@/lib/community/home";
import {
  COMMUNITY_LICENSE_NAME,
  COMMUNITY_LICENSE_URL,
} from "@/lib/community/licence";
import { hasReadyArt } from "@/lib/community/ready-art";
import { MIN_GATE_SCORE } from "@/lib/community/scan-samples";
import { logError } from "@/lib/log-error";
import { playgroundHref } from "@/lib/playground-links";

// Every community page. The tabbed views (the overview, "All" and the
// galleries) share one frame, drawn here so it stays put while they switch:
// the header, the tabs and the licence line (CommunityShell). The tab set
// is decided here, once, from what's published, so it's the same on every
// view. Other pages under /community draw their own.
//
// The @modal slot: "Make a collection or kit" opens as a modal over the
// community page it was opened from (see @modal/(.)new). A direct visit to
// /community/new still gets the full page.
//
// The views' skeletons (components/community/community-skeletons.tsx) are
// set up here, square and in one shimmer as in the signed-in app.

/** The header's ASCII field, for the community's own address. */
let field: Promise<string[]> | null = null;
let fieldFor = "";

/**
 * The field's rows, built once per address. A field that can't be built is
 * logged and left out (it's decoration), and tried again next time.
 */
function communityField(): Promise<string[]> {
  const url = new URL("/community", appOrigin()).toString();
  if (!field || fieldFor !== url) {
    fieldFor = url;
    field = qrModules(url)
      .then((modules) => fieldRows(modules))
      .catch((error: unknown) => {
        field = null;
        logError(error instanceof Error ? error : new Error(String(error)), {
          where: "community header field",
        });
        return [];
      });
  }
  return field;
}

export default async function CommunityLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
}) {
  await readsDatabaseWhileRendering();
  const [collections, templates, kits, aiArt, rows] = await Promise.all([
    hasCollections(),
    hasTemplates(),
    hasKits(),
    hasReadyArt(),
    communityField(),
  ]);

  return (
    <SkeletonProvider>
      <CommunityShell
        actions={
          // One Make: your own design in the editor, or a collection of
          // what's published here (its modal, @modal/(.)new).
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="shrink-0 px-3 sm:px-4">
                Make
                <ArrowDown2 aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem asChild>
                <Link href={playgroundHref({ tab: "design" })}>
                  <Brush2 aria-hidden />
                  Your own QR code
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/community/new">
                  <FolderAdd aria-hidden />A collection
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
        field={rows.length > 0 && <HeaderFieldArt rows={rows} />}
        footer={
          <div className="hc-row">
            {/* Ready-made AI art isn't under CC0 (the terms: designs nobody
                has claimed stay QRdx's, and a claimed one is the claimer's),
                so with its tab the line names what is. */}
            <p className="hc-in qx-cm-licence">
              {aiArt
                ? "Frames, themes, page templates, collections and kits are free under "
                : "Everything here is free under "}
              <a
                href={COMMUNITY_LICENSE_URL}
                rel="noopener noreferrer"
                target="_blank"
              >
                {COMMUNITY_LICENSE_NAME}
              </a>
              : use {aiArt ? "them" : "it"} for anything, no credit needed.{" "}
              <CommunityScanRule minScore={MIN_GATE_SCORE} />
              {aiArt &&
                " Ready-made AI art isn't under CC0: each design goes to the one workspace that claims it."}
            </p>
          </div>
        }
        tabs={visibleTabs({ collections, templates, kits, aiArt })}
      >
        {children}
      </CommunityShell>
      {modal}
    </SkeletonProvider>
  );
}
