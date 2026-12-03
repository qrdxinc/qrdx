"use client";

import { CANONICAL_HOST } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import { QRCodeSVG } from "qrdx";
import type { ThemeStyles } from "@/types/theme";

/**
 * A rich AI suggestion: a mini live preview in its colors, a title and a
 * hint, on the panel's surface (no edge at rest, a soft fill on hover).
 */
export function PromptCard({
  title,
  hint,
  preview,
  onClick,
  disabled,
  className,
}: {
  title: string;
  hint?: string;
  preview: Partial<ThemeStyles>;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      className={cn(
        "group flex min-w-0 items-center gap-3 rounded-xl p-2 pe-3 text-start outline-none",
        "transition-[background-color,transform] duration-200 ease-out hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:ring-ring/40 focus-visible:ring-[3px] active:scale-[0.98] motion-reduce:transform-none",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white p-0.5 ring-1 ring-black/5 [&_svg]:size-full">
        <QRCodeSVG
          bgColor={preview.bgColor}
          bodyPattern={preview.bodyPattern}
          cornerEyeDotPattern={preview.cornerEyeDotPattern}
          cornerEyePattern={preview.cornerEyePattern}
          dotColor={preview.dotColor}
          eyeColor={preview.eyeColor}
          fgColor={preview.fgColor}
          level="L"
          margin={1}
          size={44}
          value={CANONICAL_HOST}
        />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm leading-5 font-medium">
          {title}
        </span>
        {hint && (
          <span className="text-muted-foreground block truncate text-xs leading-4">
            {hint}
          </span>
        )}
      </span>
    </button>
  );
}
