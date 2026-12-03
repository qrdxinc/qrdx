import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PAGE_TITLE, SECTION_LEDE } from "@/components/sections/type-scale";
import { Gallery } from "./gallery";

// The review page for the ASCII frame sets (generated/ascii): every set at
// its real size with a frame scrubber, play/pause, light/dark, a reduced-
// motion preview, bytes and the time each paint takes. Dev only: not built
// into production.

export const metadata: Metadata = {
  title: "Frame sets",
  robots: { index: false, follow: false },
};

export default function FxSheetPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="relative mx-auto w-full max-w-7xl border-x [counter-reset:qsec]">
      <div className="absolute top-0 inset-s-6 z-10 block h-full w-px border-s border-border" />
      <div className="absolute top-0 inset-e-6 z-10 block h-full w-px border-e border-border" />
      <header className="flex flex-col gap-4 px-10 pt-14 pb-8">
        <p className="font-mono text-[11px] text-muted-foreground uppercase tracking-wider">
          [ fx ] · ASCII frames
        </p>
        <h1 className={PAGE_TITLE}>Frame sets</h1>
        <p className={SECTION_LEDE}>
          Every generated set at its real size. Scrub the frames, pause, switch
          the theme, hold the still frame that reduced motion shows, and read
          the bytes and the paint time per frame.
        </p>
      </header>
      <Gallery />
      <div className="h-14" />
    </main>
  );
}
