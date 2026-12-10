"use client";

import { forgetShapes, type RevealSpec, smart } from "skullet";
import {
  SkeletonBox,
  Skeleton as SkeletonView,
  SkeletonSuspense,
  SkulletProvider,
} from "skullet/react";
import { type ReactNode, useMemo } from "react";
import { useCspNonce } from "@/components/csp-nonce";

/**
 * Skeletons in the clean look: the one file the app reaches the skeleton
 * library through, so swapping it later touches only this file.
 *
 * How it works: a skeleton renders the real component with sample data,
 * unseen, measures its lines of text and its blocks, and draws a bar over
 * each, so the skeleton takes exactly the room the content will and nothing
 * moves when the data arrives. Reveals are `smart` (at once when the data
 * beats 150 ms or someone is mid-gesture, rows in reading order otherwise)
 * with a short blur-to-sharp entrance; reduced motion shows still bars and
 * reveals at once. The bars' colours are styles/clean-app.css's
 * (--skullet-base, --skullet-highlight, both themes); the shapes are square.
 *
 * - `Skeleton`: `<Skeleton data={x} sample={SAMPLE}>{(x) => <Card x={x} />}</Skeleton>`
 *   for client-loaded parts, or `<Skeleton loading>` over plain children.
 * - `PageSkeleton`: a route's loading.tsx, the page's own view rendered from
 *   sample data, with "Loading…" read to screen readers.
 * - `SkeletonSuspense`: a Suspense boundary whose fallback is the measured
 *   part (`skeleton={<Part {...SAMPLE} />}`), for async server parts.
 * - `SkeletonBox`: one bar of a given size, where there's nothing to measure.
 *
 * In jsdom (vitest) there's no layout: reveals are instant and the content
 * is in the document as soon as its data is; the sample sits in an
 * aria-hidden copy while loading, so tests query by role.
 */

/** The reveal: `smart`, each piece coming in from a 4px blur. */
export const SKELETON_REVEAL: RevealSpec = {
  ...smart,
  enter: { filter: "blur(4px)" },
};

/** One slow shimmer across the page, square bars; colours come from CSS. */
const THEME = { animation: "shimmer", speed: "slow", radius: "0px" } as const;

/**
 * Sets skeletons up for what's inside it, with this request's CSP nonce for
 * the inline script and style it renders. Mounted by the signed-in app's
 * shell (components/app-shell/app-shell.tsx), not the root: pages without
 * skeletons (the site's, customers' hosted pages) don't load the library.
 * A skeleton outside a provider still works, with the default reveal.
 */
export function SkeletonProvider({ children }: { children: ReactNode }) {
  const nonce = useCspNonce();
  const theme = useMemo(() => THEME, []);
  return (
    <SkulletProvider nonce={nonce} reveal={SKELETON_REVEAL} theme={theme}>
      {children}
    </SkulletProvider>
  );
}

/** A route's loading.tsx: the page's own view from sample data, drawn as bars. */
export function PageSkeleton({
  label,
  className,
  children,
}: {
  /** Read to screen readers while loading ("Loading…") */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <SkeletonView className={className} label={label} loading>
      {children}
    </SkeletonView>
  );
}

/** Clears the shapes remembered across visits (`id` skeletons); on sign-out. */
export function forgetSkeletonShapes() {
  forgetShapes();
}

export type { SkeletonProps } from "skullet/react";
export { SkeletonBox, SkeletonSuspense, SkeletonView as Skeleton };
