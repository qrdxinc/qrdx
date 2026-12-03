"use client";

import { cn } from "@repo/design-system/lib/utils";
import { ArrowSwapHorizontal } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import * as React from "react";
import { TypeIconTile } from "@/components/editor/content-type-icons";
import { ContentTypeModal } from "@/components/editor/content-type-modal";
import { useContentText } from "@/components/i18n/content-text";
import { useQREditorStore } from "@/store/editor-store";
import { CONTENT_TYPES_METADATA } from "@/types/qr-content";

/**
 * The current QR type at the top of the Content tab, as one row on the
 * panel (no box of its own): its mark, its name and what it does, and
 * "Change", which opens the type picker. The whole row is the button.
 */
export function ContentTypeSelector({ className }: { className?: string }) {
  const t = useTranslations("editor.contentTypeSelector");
  const tc = useContentText();
  const contentType = useQREditorStore((state) => state.contentType);
  const [modalOpen, setModalOpen] = React.useState(false);

  const currentType = CONTENT_TYPES_METADATA.find(
    (meta) => meta.type === contentType,
  );

  return (
    <>
      <button
        aria-haspopup="dialog"
        className={cn(
          "group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-start transition-colors outline-none",
          "hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:ring-ring/40 focus-visible:ring-[3px]",
          className,
        )}
        onClick={() => setModalOpen(true)}
        type="button"
      >
        <TypeIconTile icon={currentType?.icon} type={currentType?.type} />
        <span className="min-w-0 flex-1">
          <span className="text-muted-foreground block text-[11px] leading-4 font-medium tracking-wider uppercase">
            {t("qrCodeType")}
          </span>
          <span className="block truncate text-sm leading-5 font-medium">
            {currentType ? tc(currentType.label) : t("chooseAType")}
            {currentType && (
              <span className="text-muted-foreground font-normal">
                {" "}
                · {tc(currentType.description)}
              </span>
            )}
          </span>
        </span>
        <span className="text-muted-foreground group-hover:text-foreground flex shrink-0 items-center gap-1.5 text-xs font-medium transition-colors">
          <ArrowSwapHorizontal className="size-3.5" />
          {t("change")}
        </span>
      </button>

      <ContentTypeModal onOpenChange={setModalOpen} open={modalOpen} />
    </>
  );
}
