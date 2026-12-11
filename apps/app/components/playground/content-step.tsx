"use client";

import { cn } from "@repo/design-system/lib/utils";
import { Category } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ExampleForm } from "@/components/editor/content-forms/example-form";
import { getTypeIcon } from "@/components/editor/content-type-icons";
import { ContentTypeModal } from "@/components/editor/content-type-modal";
import { FORMS } from "@/components/editor/control-sections/content-controls";
import { useContentText } from "@/components/i18n/content-text";
import { soundEvent } from "@/lib/sound/emit";
import { useQREditorStore } from "@/store/editor-store";
import {
  CONTENT_CATEGORIES,
  CONTENT_TYPES_METADATA,
  type ContentType,
} from "@/types/qr-content";
import { useContentFocusStore } from "./content-focus";
import { StepFooter } from "./step-parts";

/** The types people pick most, as the type picker's Popular group lists them. */
const POPULAR: readonly ContentType[] =
  CONTENT_CATEGORIES.find((category) => category.id === "popular")?.types ?? [];
const TILES = 8;

/** The first field of the type's form: a text box, not a button or a menu. */
const FIELD =
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([disabled]), textarea:not([disabled])';

/**
 * The type as a row of large, labelled choices: the most-used first (the
 * current one always among them), then "More types", the full picker with
 * search, recent types and the hosted pages.
 */
function TypeChoices() {
  const t = useTranslations("editor.playground.content");
  const tc = useContentText();
  const contentType = useQREditorStore((state) => state.contentType);
  const setContentType = useQREditorStore((state) => state.setContentType);
  const [pickerOpen, setPickerOpen] = useState(false);

  const shown = POPULAR.includes(contentType)
    ? POPULAR.slice(0, TILES)
    : [contentType, ...POPULAR.slice(0, TILES - 1)];

  return (
    <fieldset aria-label={t("type")} className="qx-pg-types">
      {shown.map((type) => {
        const meta = CONTENT_TYPES_METADATA.find((item) => item.type === type);
        const TypeIcon = getTypeIcon(meta?.icon);
        const selected = type === contentType;
        return (
          <button
            aria-pressed={selected}
            className="qx-pg-type"
            key={type}
            onClick={() => {
              if (selected) return;
              setContentType(type);
              soundEvent("select");
            }}
            title={meta ? tc(meta.description) : undefined}
            type="button"
          >
            <TypeIcon aria-hidden variant={selected ? "Bold" : "Linear"} />
            <span>{meta ? tc(meta.label) : type}</span>
          </button>
        );
      })}
      <button
        aria-haspopup="dialog"
        className="qx-pg-type"
        data-more=""
        onClick={() => setPickerOpen(true)}
        type="button"
      >
        <Category aria-hidden />
        <span>{t("moreTypes")}</span>
      </button>
      <ContentTypeModal onOpenChange={setPickerOpen} open={pickerOpen} />
    </fieldset>
  );
}

/**
 * Step 1: what the code opens. The type, its form with the first field
 * ready to type in (a link for a website, with Static or Dynamic under it),
 * then on to the look.
 */
export function ContentStep({ onNext }: { onNext: () => void }) {
  const t = useTranslations("editor.playground.content");
  const contentType = useQREditorStore((state) => state.contentType);
  const hasContent = useQREditorStore((state) => state.value.trim() !== "");
  const nonce = useContentFocusStore((state) => state.nonce);
  const reason = useContentFocusStore((state) => state.reason);
  const settle = useContentFocusStore((state) => state.settle);
  const formRef = useRef<HTMLDivElement>(null);
  const Form = FORMS[contentType];

  // The first field, ready to type in: when asked (the sample's prompt,
  // Download on the sample), and on a fine pointer when there's nothing in
  // it yet (on phones focusing would throw the keyboard over the code).
  // biome-ignore lint/correctness/useExhaustiveDependencies: only on an ask or a new type, not on every keystroke
  useEffect(() => {
    const asked = nonce > 0;
    if (!asked && (hasContent || !matchMedia("(pointer: fine)").matches))
      return;
    const frame = requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>(FIELD)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [nonce, contentType]);

  useEffect(() => {
    if (hasContent && reason) settle();
  }, [hasContent, reason, settle]);

  return (
    <div className="qx-pg-step">
      <div className="qx-pg-step-body">
        <h2 className="qx-pg-h">{t("heading")}</h2>
        <TypeChoices />
        <div className="qx-pg-form" ref={formRef}>
          {reason === "download" && !hasContent && (
            <p className="qx-pg-ask" role="status">
              {contentType === "url" ? t("addLinkFirst") : t("addDetailsFirst")}
            </p>
          )}
          <ExampleForm Form={Form} key={contentType} type={contentType} />
        </div>
      </div>
      <StepFooter
        className={cn(!hasContent && "qx-pg-foot-quiet")}
        label={t("continue")}
        onClick={onNext}
      />
    </div>
  );
}
