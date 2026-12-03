import { useTranslations } from "next-intl";
import { useMemo } from "react";
import type { BlockCategory } from "@/lib/landing/registry";

// Block names, descriptions and categories in the editor, in the person's
// language (app.dashboard.pages.blockCopy). The block definitions keep their
// English (lib/landing/blocks): the renderer and the marketing site read it,
// and a block the catalog doesn't know yet shows it.

interface BlockLike {
  type: string;
  label: string;
  description?: string;
}

export function useBlockCopy() {
  const t = useTranslations("app.dashboard.pages.blockCopy");
  return useMemo(() => {
    const key = (path: string) => path as Parameters<typeof t>[0];
    return {
      label: (block: BlockLike) =>
        t.has(key(`blocks.${block.type}.label`))
          ? t(key(`blocks.${block.type}.label`))
          : block.label,
      description: (block: BlockLike) =>
        block.description && t.has(key(`blocks.${block.type}.description`))
          ? t(key(`blocks.${block.type}.description`))
          : block.description,
      category: (category: { id: BlockCategory; label: string }) =>
        t(`categories.${category.id}`),
    };
  }, [t]);
}
