"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { ArrowDown2, ArrowUp, GalleryAdd } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { SuggestedPillActions } from "./suggested-pill-actions";

const nothing = () => undefined;

/**
 * The prompt box and its suggestions (AIChatHero) as /ai's skeleton draws
 * them. The box is AIChatForm's markup in its first state (a placeholder
 * line, the preset picker on the left, the image and send buttons on the
 * right), not the form itself: that one loads the person's draft, plan and
 * presets, and AIChatHero runs a pending post-login generation, which a
 * hidden copy mustn't do. The suggestions are the page's own; they act
 * only when clicked or once an image is chosen, which a skeleton doesn't
 * allow.
 */
export function AIChatHeroSample() {
  const placeholders = useTranslations("editor.ai.chatInput.placeholders");
  const presets = useTranslations("editor.qrPresetSelect");
  const image = useTranslations("editor.ai.imageUploader");
  return (
    <div className="flex w-full flex-col gap-2">
      {/* The page's box stacks above what follows (isolate, z-10); here that
          would paint its surface over the bars drawn inside it, so the
          sample keeps only its layout. */}
      <div className="relative w-full">
        <div className="@container/form relative contain-layout">
          <div className="qx-prompt relative flex size-full min-h-[100px] flex-1 flex-col gap-2 p-2">
            <div className="relative min-h-[50px]">
              <p className="p-1 text-sm">{placeholders("minimalist")}</p>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex w-full max-w-64 items-center gap-2 overflow-hidden">
                <Button
                  className="w-full justify-between shadow-none md:min-w-56"
                  size="sm"
                  variant="outline"
                >
                  <span className="flex w-full items-center gap-3 overflow-hidden">
                    <span className="flex gap-0.5">
                      <span className="size-3 border" />
                      <span className="size-3 border" />
                    </span>
                    <span className="truncate text-start font-medium capitalize">
                      {presets("default2")}
                    </span>
                  </span>
                  <ArrowDown2 className="size-4 shrink-0" />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  className="flex items-center gap-1.5 shadow-none @max-[350px]/form:w-8"
                  size="sm"
                  variant="ghost"
                >
                  <GalleryAdd />{" "}
                  <span className="hidden @[350px]/form:inline-flex">
                    {image("image")}
                  </span>
                </Button>
                <Button className="shadow-none" size="icon-sm" variant="ghost">
                  <ArrowUp className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 py-2">
        <SuggestedPillActions
          isGeneratingTheme={false}
          onThemeGeneration={nothing}
        />
      </div>
    </div>
  );
}
