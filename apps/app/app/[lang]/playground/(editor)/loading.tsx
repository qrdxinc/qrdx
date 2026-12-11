import { PlaygroundSkeleton } from "@/components/playground/playground-skeleton";

/**
 * The editor in layout B, drawn as bars, while the page streams in: the
 * first HTML paints it before the editor's markup arrives (see ./layout.tsx),
 * and a client-side navigation shows it until the page is ready.
 */
export default function Loading() {
  return <PlaygroundSkeleton />;
}
