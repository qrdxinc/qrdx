"use client";

import { type ReactNode, useMemo } from "react";
import { forgetShapes, type RevealSpec, smart } from "skullet";
import {
  SkeletonBox,
  SkeletonSuspense,
  Skeleton as SkeletonView,
  SkulletProvider,
} from "skullet/react";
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

/** Where a skeleton keeps its sample: laid out to be measured, never shown. */
const SAMPLE_COPY = "[skullet-loading]";

/**
 * A sample's links never prefetch. The sample is hidden but still laid out,
 * and Next's <Link> prefetches whatever one shared IntersectionObserver
 * reports in view (in production): a codes list's skeleton would fetch
 * /codes/sample-3 and the rest, ids that don't exist, each a wasted function
 * call. <Link> reads no context we could set for that part of the tree (it
 * only checks a router is mounted), so this module, loaded before any
 * skeleton renders, keeps links and forms inside a sample from being
 * observed at all. Other observers (animations, lazy parts) are left alone,
 * so samples measure as before. Content that replaces a skeleton is new
 * elements outside the sample, observed as usual.
 * tests/clean/skeleton-prefetch.test.tsx holds it to Next's own <Link>.
 */
function keepSampleLinksUnobserved() {
  if (typeof IntersectionObserver !== "function") {
    return;
  }
  const proto = IntersectionObserver.prototype as IntersectionObserver & {
    qrdxSampleLinks?: true;
  };
  if (proto.qrdxSampleLinks) {
    return;
  }
  const observe = proto.observe;
  proto.observe = function observeOutsideSamples(target: Element) {
    if (
      (target instanceof HTMLAnchorElement ||
        target instanceof HTMLFormElement) &&
      target.closest(SAMPLE_COPY)
    ) {
      return;
    }
    observe.call(this, target);
  };
  proto.qrdxSampleLinks = true;
}
keepSampleLinksUnobserved();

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
