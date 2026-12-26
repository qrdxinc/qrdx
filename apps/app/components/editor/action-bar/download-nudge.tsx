"use client";

import { track } from "@repo/analytics";
import {
  type AuthPrompt,
  trackAuthPromptDismissed,
  trackAuthPromptShown,
} from "@repo/analytics/auth-prompt";
import { Button } from "@repo/design-system/components/ui/button";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrdx";
import { type ComponentProps, useEffect, useRef } from "react";
import { authPromptSurface } from "@/lib/analytics/auth-prompt";
import { FREE_DYNAMIC_CODES } from "@/lib/free-plan-limits";
import { nudgeDismissCount } from "@/lib/sign-up-nudges";

/** The download the panel follows. */
export interface DownloadMade {
  /** 1 for the first download in this tab */
  index: number;
  format: string;
}

/**
 * Under the Download button after a signed-out download: the code just
 * downloaded, and what a free account adds to it. A link (or another type
 * that can be dynamic) is offered as a dynamic code; the rest, as a saved
 * design. "Not now" rests it for a week (lib/sign-up-nudges.ts). Render it
 * only while `useSignUpNudge("after_download", …).shown`.
 */
export function DownloadNudge({
  download,
  qr,
  contentType,
  canBeDynamic,
  onCta,
  onDismiss,
}: {
  download: DownloadMade;
  qr: ComponentProps<typeof QRCodeSVG>;
  contentType: string;
  canBeDynamic: boolean;
  onCta: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("editor.actionBar.downloadDialog.afterDownload");
  const surface = authPromptSurface(usePathname());
  const prompt: AuthPrompt = { reason: "after_download", surface };
  const details = () => ({
    download_index: download.index,
    format: download.format,
    content_type: contentType,
    can_be_dynamic: canBeDynamic,
    dismiss_count: nudgeDismissCount("after_download"),
  });

  // Once for each download, as things stood when it was made.
  const shown = useRef(() => {});
  shown.current = () => trackAuthPromptShown(prompt, "nudge", details());
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new download is what counts it again
  useEffect(() => {
    shown.current();
  }, [download.index]);

  return (
    // The options above give way to it; only on a very short phone does it
    // scroll itself.
    <div className="max-h-[50dvh] shrink-0 overflow-y-auto px-6 pb-4">
      <div
        className="dark flex flex-col gap-4 rounded-none border border-[#222226] bg-[#0a0a0b] p-4 text-white sm:flex-row"
        role="note"
      >
        <div className="flex size-[64px] shrink-0 items-center justify-center overflow-hidden bg-white [&>svg]:size-full">
          <QRCodeSVG {...qr} size={64} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {t(canBeDynamic ? "dynamicTitle" : "saveTitle")}
            </p>
            <p className="text-sm text-pretty text-zinc-400">
              {t(canBeDynamic ? "dynamicBody" : "saveBody", {
                dynamic: FREE_DYNAMIC_CODES,
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              className="h-9 bg-[#155dfc] text-white hover:bg-[#155dfc]/90"
              onClick={() => {
                track("post_download_prompt_cta_clicked", details());
                onCta();
              }}
              type="button"
            >
              {t(canBeDynamic ? "dynamicCta" : "saveCta")}
            </Button>
            <Button
              className="h-9 text-zinc-400 hover:text-white"
              onClick={() => {
                trackAuthPromptDismissed(prompt, "nudge", details());
                onDismiss();
              }}
              type="button"
              variant="ghost"
            >
              {t("notNow")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
