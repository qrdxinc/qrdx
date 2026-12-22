import type { Metadata } from "next";
import Link from "next/link";
import { FrameStudio } from "@/components/sections/tools/frame-studio";
import { playgroundHref } from "@/lib/playground-links";

export const metadata: Metadata = {
  title: "Frame Studio — Custom QR frames",
  description:
    "Design a custom QR frame: geometry, CTA badge, type, colors and an uploaded SVG, then export a QRdx frame spec.",
};

export default function FrameStudioPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="border-b border-border bg-card/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              className="text-sm font-semibold tracking-tight hover:opacity-80"
              href={playgroundHref()}
            >
              QRdx
            </Link>
            <span aria-hidden className="text-muted-foreground">
              /
            </span>
            <span className="text-sm font-medium text-muted-foreground">
              Frame Studio
            </span>
          </div>
          <Link
            className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            href={playgroundHref()}
          >
            Back to Playground
          </Link>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:py-10">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Frame Studio
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Build a custom frame on QRdx&apos;s JSON frame spec. Quiet-zone
            handles keep the code uncovered, and the scan score checks the
            result before you export SVG, PDF or the spec.
          </p>
        </header>
        <FrameStudio />
      </main>
    </div>
  );
}
