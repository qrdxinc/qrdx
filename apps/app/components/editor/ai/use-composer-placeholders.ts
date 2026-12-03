"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";

/** The example prompts the AI composer cycles through, in the page's language. */
const PLACEHOLDER_KEYS = [
  "minimalist",
  "wifi",
  "contactCard",
  "retroArcade",
  "cafe",
  "neonClub",
  "logoColors",
] as const;

/**
 * The composer's rotating placeholders. One array per language: the
 * textarea restarts its cycle when the array changes, so it must stay the
 * same between renders.
 */
export function useComposerPlaceholders(): string[] {
  const t = useTranslations("editor.ai.chatInput.placeholders");
  return useMemo(() => PLACEHOLDER_KEYS.map((key) => t(key)), [t]);
}
