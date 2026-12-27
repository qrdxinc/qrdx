"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useSyncExternalStore } from "react";
import { NEW_CHIP } from "@/components/community/card-layout";
import { NewTag } from "@/components/new-tag";
import { isNewUntil, type NewUntil } from "@/config/navigation";

const subscribe = () => () => {};

/**
 * Whether a menu or footer link is still new (config/navigation.ts
 * `newUntil`). Most pages with the header are static, so it's decided in the
 * browser after hydration (the server and a build say no): a build that
 * outlives the date never shows a stale tag or mismatches. `now` is for tests.
 */
export function useIsNewUntil(
  newUntil: NewUntil | undefined,
  now?: Date,
): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isNewUntil(newUntil, now),
    () => false,
  );
}

/**
 * The footer's tag: the same blue square and word without the box, as the
 * clean kit's group labels are set (mono, uppercase), so a name and its tag
 * stay on one line in the footer's narrow columns.
 */
const PLAIN =
  "h-auto gap-1 rounded-none border-0 bg-transparent p-0 font-mono font-normal text-[10px] leading-none uppercase tracking-[0.06em] text-[var(--hc-blue,var(--color-primary))] [&>span]:size-1.5 [&>span]:rounded-none [&>span]:bg-[var(--hc-blue,var(--color-primary))]";

/**
 * The "New" tag after a link's name, until `newUntil`: the community cards'
 * tag (components/new-tag.tsx with the clean kit's white tag and blue
 * square, `qx-cm-new`) in the header's menus and the mobile menu, and its
 * plain form in the footer.
 */
export function NavNewTag({
  newUntil,
  now,
  plain = false,
  className,
}: {
  newUntil?: NewUntil;
  now?: Date;
  plain?: boolean;
  className?: string;
}) {
  const isNew = useIsNewUntil(newUntil, now);
  if (!isNew) return null;
  return (
    <NewTag
      className={cn(plain ? PLAIN : NEW_CHIP, "shrink-0", className)}
      data-new-tag=""
    />
  );
}
