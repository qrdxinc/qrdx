"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import {
  Add,
  ArrowDown2,
  Barcode,
  Brush2,
  DocumentText1,
  DocumentUpload,
  ScanBarcode,
  TaskSquare,
} from "iconsax-reactjs";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import {
  useCan,
  useWorkspace,
  useWorkspaceHref,
} from "@/components/workspace-provider";
import { workspaceHref } from "@/lib/workspace-paths";
import { useCreate } from "./create-actions";
import { isSettingsPath } from "./nav-config";

/**
 * Pages whose own filled button leads (a page's, barcode's or theme's "New
 * …", which carry their own limit checks, or one thing's own Edit or Save):
 * one code's, page's or barcode's page, and the pages, barcodes and themes
 * lists. Create steps back to a hairline there.
 */
export function hasOwnPrimary(
  pathname: string | null,
  slug: string | null,
): boolean {
  if (!(pathname && slug)) return false;
  const rest = pathname.slice(workspaceHref(slug).length);
  if (/^\/(pages|barcodes|themes)(\/|$)/.test(rest)) return true;
  const code = /^\/codes\/([^/]+)/.exec(rest)?.[1];
  return code !== undefined && code !== "import" && code !== "keep";
}

/**
 * The app's one "make something" entry point: a split button at the end of
 * the top bar (styles/clean-calm.css .qa-split). The main half starts a
 * dynamic code; the arrow lists everything. On Home, the codes list,
 * analytics and files it is the screen's one filled button and page heads
 * don't repeat it; where a page's own button leads (hasOwnPrimary) it is
 * outlined; settings pages have their own primary (Save), so it stays out
 * of them.
 */
export function CreateMenu() {
  const t = useTranslations("app.shell.createMenu");
  const create = useCreate();
  const href = useWorkspaceHref();
  const pathname = usePathname();
  const slug = useWorkspace()?.slug ?? null;
  // Viewers and billing members can't create anything in the workspace.
  const canWrite = useCan("content.write");
  if (!canWrite || (pathname && isSettingsPath(pathname))) return null;

  return (
    <div
      className="qa-split"
      data-quiet={hasOwnPrimary(pathname, slug) || undefined}
    >
      {/* Its name is its visible label (the label shows from 640 px; the
          icon alone below keeps the same name). */}
      <Button aria-label={t("newCode")} onClick={() => create("code")}>
        <Add aria-hidden />
        <span className="hidden sm:inline">{t("newCode")}</span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label={t("moreToCreate")}>
            <ArrowDown2 aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => create("code")}>
            <ScanBarcode aria-hidden />
            {t("dynamicQrCode")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => create("page")}>
            <DocumentText1 aria-hidden />
            {t("landingPage")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => create("form")}>
            <TaskSquare aria-hidden />
            {t("form")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => create("barcode")}>
            <Barcode aria-hidden />
            {t("barcode")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href={href("/codes/import")}>
              <DocumentUpload aria-hidden />
              {t("importCodes")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/playground">
              <Brush2 aria-hidden />
              {t("openTheEditor")}
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
