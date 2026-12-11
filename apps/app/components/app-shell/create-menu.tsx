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
import { type CreateKind, useCreate } from "./create-actions";
import { isSettingsPath } from "./nav-config";

/** What the main half makes: a page in Pages & forms, a barcode among the barcodes, else a dynamic code. */
export function mainCreateKind(
  pathname: string | null,
  slug: string | null,
): Extract<CreateKind, "code" | "page" | "barcode"> {
  if (!(pathname && slug)) return "code";
  const at = (path: string) => {
    const base = workspaceHref(slug, path);
    return pathname === base || pathname.startsWith(`${base}/`);
  };
  if (at("/pages")) return "page";
  if (at("/barcodes")) return "barcode";
  return "code";
}

/**
 * One code, page or barcode's own page, where that thing's main action
 * (Edit link, Save) is the screen's filled button and Create steps back.
 */
export function isDetailPath(pathname: string | null, slug: string | null) {
  if (!(pathname && slug)) return false;
  const rest = pathname.slice(workspaceHref(slug).length);
  const match = /^\/(codes|pages|barcodes)\/([^/]+)/.exec(rest);
  if (!match) return false;
  const [, area, id] = match;
  if (area === "codes") return id !== "import" && id !== "keep";
  if (area === "barcodes") return id !== "new";
  return true;
}

/**
 * The app's one "make something" entry point and, on a list or Home, the
 * screen's one primary action: a blue split button at the end of the top
 * bar (styles/clean-calm.css .qa-split). The main half makes what the area
 * is about (a page in Pages & forms, a barcode among the barcodes, else a
 * dynamic code); the arrow lists everything. Page heads don't repeat it. On
 * one code's (page's, barcode's) own page it turns outlined, so that
 * thing's own action leads; settings pages have their own primary (Save),
 * so it stays out of them.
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
  const main = mainCreateKind(pathname, slug);
  const mainLabel =
    main === "page"
      ? t("newPage")
      : main === "barcode"
        ? t("newBarcode")
        : t("newCode");

  return (
    <div
      className="qa-split"
      data-quiet={isDetailPath(pathname, slug) || undefined}
    >
      <Button
        aria-label={main === "code" ? t("newDynamicQrCode") : mainLabel}
        onClick={() => create(main)}
      >
        <Add aria-hidden />
        <span className="hidden sm:inline">{mainLabel}</span>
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
