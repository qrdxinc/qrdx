"use client";

import dynamic from "next/dynamic";
import { BrandKitProvider } from "@/components/brand-kit/brand-kit-provider";
import type { EditorProps } from "./editor";

/**
 * The playground editor as its own chunk. A visit still server-renders it
 * and preloads its code with the page, but a <Link> prefetch of the static
 * /playground no longer downloads the whole editor on every page that links
 * to it.
 */
const Editor = dynamic(() => import("./editor"));

export function LazyEditor(props: EditorProps) {
  return (
    <BrandKitProvider>
      <Editor {...props} />
    </BrandKitProvider>
  );
}
