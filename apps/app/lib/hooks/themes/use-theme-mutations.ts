import { track } from "@repo/analytics";
import { toast } from "@repo/design-system";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { createTheme, deleteTheme, updateTheme } from "@/actions/qr-themes";
import { useLocaleRouter as useRouter } from "@/components/i18n/locale-link";
import { guardExport } from "@/lib/brand-kit/export-guard";
import { isUnauthorized } from "@/lib/handle-unauthorized";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import { useThemePresetStore } from "@/store/theme-preset-store";
import { ErrorCode } from "@/types/errors";
import type { ThemeStyles } from "@/types/theme";
import type { Theme } from "@/types/theme-row";
import { themeKeys } from "./use-themes-data";

type Translate = ReturnType<
  typeof useTranslations<"editor.hooks.useThemeMutations">
>;

function handleMutationError(
  error: Error,
  operation: "create" | "update" | "delete",
  t: Translate,
) {
  if (isUnauthorized(error)) {
    return error;
  }

  console.error(`Theme ${operation} error:`, error);

  const errorName = error.name;

  if (error.name !== "UnauthorizedError" && error.name !== "ValidationError") {
    track("theme_save_failed", { operation, error_type: errorName });
  }

  const getErrorMessage = (error: Error) => {
    switch (error.name) {
      case "UnauthorizedError":
        return t("errors.signIn");
      case "ValidationError":
        return error.message || t("errors.invalidInput");
      case "ThemeNotFoundError":
        return t("errors.notFound");
      default:
        return t("errors.unexpected");
    }
  };

  toast.error(t(`failed.${operation}`), {
    description: getErrorMessage(error),
  });

  return error;
}

/** The plan's saved-theme limit, already shown (its message is translated). */
class ThemeLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ThemeLimitError";
  }
}

export function useCreateTheme() {
  const t = useTranslations("editor.hooks.useThemeMutations");
  const tBrand = useTranslations("editor.brandKit");
  // The limit message comes back in this page's language
  // (lib/i18n/action-locale.ts).
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { registerPreset } = useThemePresetStore();
  const { openGetProDialog } = useGetProDialogStore();

  return useMutation({
    mutationFn: async (data: { name: string; style: ThemeStyles }) => {
      const gate = await guardExport(data.style, "https://qrdx.dev", {
        locked: tBrand("locked"),
        blocked: (score, min) => tBrand("scoreBlocked", { score, min }),
        warn: (score, min) => tBrand("scoreWarn", { score, min }),
      });
      if (!gate.ok)
        throw new Error(gate.message ?? "This design can't be saved.");
      const result = await createTheme(
        { ...data, scanScoreOverride: gate.override },
        locale,
      );

      // Handle theme limit error explicitly (returns ActionResult, not thrown)
      if (!result.success) {
        if (result.error.code === ErrorCode.THEME_LIMIT_REACHED) {
          toast.error(t("themeLimitReached"), {
            description: result.error.message,
          });
          openGetProDialog();
          throw new ThemeLimitError(result.error.message);
        }
        // Throw to trigger onError for other error handling
        throw new Error(result.error.message);
      }

      return result.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(
        themeKeys.lists(),
        (old: Theme[] | undefined) => {
          return old ? [...old, data] : [data];
        },
      );

      registerPreset(data.id, {
        label: data.name,
        source: "SAVED",
        createdAt: data.createdAt.toISOString(),
        styles: data.style,
        scope: "personal",
        canEdit: true,
      });

      toast.success(t("themeCreated"), {
        description: t("nameHasBeenCreatedSuccessfully", { name: data.name }),
      });
    },
    onError: (error) => {
      // Theme limit errors are already handled in mutationFn, skip duplicate
      // toast (by type: the message is in the page's language)
      if (error instanceof ThemeLimitError) return;
      handleMutationError(error as Error, "create", t);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: themeKeys.lists() });
    },
  });
}

export function useUpdateTheme() {
  const t = useTranslations("editor.hooks.useThemeMutations");
  const tBrand = useTranslations("editor.brandKit");
  const queryClient = useQueryClient();
  const { updatePreset } = useThemePresetStore();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      name?: string;
      styles?: ThemeStyles;
    }) => {
      if (!data.styles) return updateTheme(data);
      const gate = await guardExport(data.styles, "https://qrdx.dev", {
        locked: tBrand("locked"),
        blocked: (score, min) => tBrand("scoreBlocked", { score, min }),
        warn: (score, min) => tBrand("scoreWarn", { score, min }),
      });
      if (!gate.ok)
        throw new Error(gate.message ?? "This design can't be saved.");
      return updateTheme({ ...data, scanScoreOverride: gate.override });
    },
    onMutate: async (updatedTheme) => {
      await queryClient.cancelQueries({ queryKey: themeKeys.lists() });
      await queryClient.cancelQueries({
        queryKey: themeKeys.detail(updatedTheme.id),
      });

      const previousThemes = queryClient.getQueryData(themeKeys.lists());
      const previousTheme = queryClient.getQueryData(
        themeKeys.detail(updatedTheme.id),
      );

      queryClient.setQueryData(
        themeKeys.lists(),
        (old: Theme[] | undefined) => {
          if (!old) return [];
          return old.map((theme) =>
            theme.id === updatedTheme.id
              ? {
                  ...theme,
                  ...(updatedTheme.name && { name: updatedTheme.name }),
                  ...(updatedTheme.styles && { styles: updatedTheme.styles }),
                  updatedAt: new Date(),
                }
              : theme,
          );
        },
      );

      return { previousThemes, previousTheme };
    },
    onSuccess: (data) => {
      queryClient.setQueryData(themeKeys.detail(data.id), data);
      queryClient.setQueryData(
        themeKeys.lists(),
        (old: Theme[] | undefined) => {
          if (!old) return [data];
          return old.map((theme) => (theme.id === data.id ? data : theme));
        },
      );

      updatePreset(data.id, {
        label: data.name,
        source: "SAVED",
        createdAt: data.createdAt.toISOString(),
        styles: data.style,
      });

      toast.success(t("themeUpdated"), {
        description: t("nameHasBeenUpdatedSuccessfully", { name: data.name }),
      });
    },
    onError: (error, variables, context) => {
      if (context?.previousThemes) {
        queryClient.setQueryData(themeKeys.lists(), context.previousThemes);
      }
      if (context?.previousTheme) {
        queryClient.setQueryData(
          themeKeys.detail(variables.id),
          context.previousTheme,
        );
      }
      handleMutationError(error as Error, "update", t);
    },
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: themeKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: themeKeys.detail(variables.id),
      });
    },
  });
}

export function useDeleteTheme() {
  const t = useTranslations("editor.hooks.useThemeMutations");
  const queryClient = useQueryClient();
  const { unregisterPreset } = useThemePresetStore();
  const router = useRouter();

  return useMutation({
    mutationFn: (themeId: string) => deleteTheme(themeId),
    onMutate: async (themeId) => {
      await queryClient.cancelQueries({ queryKey: themeKeys.lists() });
      const previousThemes = queryClient.getQueryData(themeKeys.lists());

      queryClient.setQueryData(
        themeKeys.lists(),
        (old: Theme[] | undefined) => {
          return old ? old.filter((theme) => theme.id !== themeId) : [];
        },
      );

      return { previousThemes, themeId };
    },
    onSuccess: (data, themeId) => {
      unregisterPreset(themeId);
      queryClient.removeQueries({ queryKey: themeKeys.detail(themeId) });

      toast.success(t("themeDeleted"), {
        description: t("nameHasBeenDeletedSuccessfully", { name: data.name }),
      });
      router.refresh();
    },
    onError: (error, _themeId, context) => {
      if (context?.previousThemes) {
        queryClient.setQueryData(themeKeys.lists(), context.previousThemes);
      }
      handleMutationError(error as Error, "delete", t);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: themeKeys.lists() });
    },
  });
}
