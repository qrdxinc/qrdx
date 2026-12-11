import {
  PlaygroundSkeleton,
  SAMPLE_QR_SRC,
} from "@/components/playground/playground-skeleton";

/**
 * The editor in layout B, its controls drawn as bars and the sample code
 * as it will be, while the page streams in: the first HTML paints it before
 * the editor's markup arrives (see ./layout.tsx), and a client-side
 * navigation shows it until the page is ready. /playground opens in the
 * default look, so the sample code is the one coming.
 */
export default function Loading() {
  return <PlaygroundSkeleton sampleSrc={SAMPLE_QR_SRC} />;
}
