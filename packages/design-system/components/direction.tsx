"use client";

import { Direction } from "radix-ui";
import type { FC, ReactNode } from "react";

export type ReadingDirection = "ltr" | "rtl";

/**
 * Radix primitives take the reading direction from React context, not from
 * the page's `dir`. Without this provider they all run left to right in
 * Arabic and Hebrew: submenus open on the wrong side, and sliders, tabs and
 * arrow keys run backwards. The app's roots wrap their pages in it with the
 * language's direction (components/root-document.tsx, and AppMessages for
 * the signed-in app).
 */
export const DirectionProvider: FC<{
  dir: ReadingDirection;
  children?: ReactNode;
}> = Direction.Provider;

/** The direction the nearest DirectionProvider gives ("ltr" without one). */
export const useDirection: (local?: ReadingDirection) => ReadingDirection =
  Direction.useDirection;
