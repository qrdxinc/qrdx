"use client";

import dynamic from "next/dynamic";
import {
  PlaygroundSkeleton,
  SAMPLE_QR_SRC,
} from "./playground/playground-skeleton";

/**
 * The playground editor as its own chunk. A visit still server-renders it
 * and preloads its code with the page, but a <Link> prefetch of the static
 * /playground no longer downloads the whole editor on every page that links
 * to it. While the chunk loads after a client-side navigation, the editor's
 * skeleton holds its place, as the route's loading view did.
 */
export const LazyEditor = dynamic(() => import("./editor"), {
  loading: () => <PlaygroundSkeleton sampleSrc={SAMPLE_QR_SRC} />,
});
