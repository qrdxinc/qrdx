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
import { useTranslations } from "next-intl";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { useCan, useWorkspaceHref } from "@/components/workspace-provider";
import { useCreate } from "./create-actions";

/**
 * The app's one "make something" entry point, on every app page: a split
 * button. The main half starts a dynamic code; the arrow lists the rest.
 *
 * It is outlined, never filled: Home, Codes and Pages put their own
 * filled "New …" button in the page header, and one filled button a screen
 * is enough. Both halves stay `ghost` inside the bordered wrapper
 * (tests/app-shell/create-menu.test.tsx pins it).
 */
export function CreateMenu() {
  const t = useTranslations("app.shell.createMenu");
  const create = useCreate();
  const href = useWorkspaceHref();
  // Viewers and billing members can't create anything in the workspace.
  const canWrite = useCan("content.write");
  if (!canWrite) return null;

  return (
    // styles/clean-app.css .qa-split: one hairline round both halves.
    <div className="qa-split">
      <Button
        aria-label={t("newDynamicQrCode")}
        onClick={() => create("code")}
        variant="ghost"
      >
        <Add aria-hidden />
        <span className="hidden sm:inline">{t("newCode")}</span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label={t("moreToCreate")} variant="ghost">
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
