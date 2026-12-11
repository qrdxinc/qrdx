"use client";

import {
  useLocalizeHref,
  useLocaleRouter as useRouter,
} from "@/components/i18n/locale-link";
import { useAIQRGenerationCore } from "@/lib/hooks/use-ai-qr-generation-core";
import { useChatContext } from "@/lib/hooks/use-chat-context";
import { useGuards } from "@/lib/hooks/use-gaurds";
import { usePostLoginAction } from "@/lib/hooks/use-post-login-action";
import { playgroundHref } from "@/lib/playground-links";
import { usePreferencesStore } from "@/store/preferences-store";
import type { AIPromptData } from "@/types/ai";
import { AIChatForm } from "./ai-chat-form";
import { SuggestedPillActions } from "./suggested-pill-actions";

export function AIChatHero() {
  const { startNewChat } = useChatContext();
  const { generateQRCore, isGenerating, cancelGeneration } =
    useAIQRGenerationCore();
  const { checkValidSession, checkValidSubscription } = useGuards();
  const router = useRouter();
  const localize = useLocalizeHref();

  const { setChatSuggestionsOpen } = usePreferencesStore();

  const handleRedirectAndThemeGeneration = (promptData: AIPromptData) => {
    if (!checkValidSession("ai_chat", "AI_GENERATE_FROM_PAGE", { promptData }))
      return;
    if (!checkValidSubscription()) return;

    startNewChat();
    setChatSuggestionsOpen(true);

    generateQRCore(promptData);
    router.push(localize(playgroundHref({ tab: "ai" })));
  };

  usePostLoginAction("AI_GENERATE_FROM_PAGE", ({ promptData }) => {
    handleRedirectAndThemeGeneration(promptData);
  });

  // The page's own hero holds the heading (app/[lang]/(home)/ai/(chat)/page.tsx);
  // this is the prompt box and its quick suggestions under it.
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="relative isolate z-10 w-full">
        <AIChatForm
          onThemeGeneration={handleRedirectAndThemeGeneration}
          isGeneratingTheme={isGenerating}
          onCancelThemeGeneration={cancelGeneration}
        />
      </div>

      {/* Quick suggestions wrap instead of hiding behind the edge */}
      <div className="flex flex-wrap gap-2 py-2">
        <SuggestedPillActions
          onThemeGeneration={handleRedirectAndThemeGeneration}
          isGeneratingTheme={isGenerating}
        />
      </div>
    </div>
  );
}
