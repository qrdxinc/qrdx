import { cn } from "@repo/design-system/lib/utils";
import { ArrowLeft } from "iconsax-reactjs";
import { use } from "react";
import {
  LoadingRegion,
  Skeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";
import { CELL_PAD } from "@/components/sections/frame";
import { getAppTranslations } from "@/lib/i18n/app-locale";

/**
 * One saved barcode's skeleton (barcodes/[id]/page.tsx): the page's own
 * head from a sample (the back link, a typical title, "EAN-13 · Updated
 * …", the actions button), then the generator's two ruled cells as shapes:
 * the form's fields as labels over boxes, and the picture's well, the
 * export note, the scan check, the downloads and Save. The generator
 * itself isn't drawn here: it would load the barcode encoder just to be
 * measured. Labels are the form's typical words, measured, never shown.
 */

/** A field: its label over its box (an input, a select). */
function Field({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <p className="text-sm leading-none font-medium">{label}</p>
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

/** A slider row: its label and value, then the track. */
function Slider({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <p className="font-medium">{label}</p>
        <p className="font-mono text-xs">{value}</p>
      </div>
      <Skeleton className="h-4 w-full" />
    </div>
  );
}

export default function BarcodeDetailLoading() {
  const t = use(getAppTranslations("app.dashboard.barcodes.page"));
  return (
    <LoadingRegion className="space-y-0">
      <div className="qd-bce">
        <span className="qd-back">
          <ArrowLeft aria-hidden className="rtl:-scale-x-100" />
          {t("allBarcodes")}
        </span>
        <div className="qa-head">
          <div className="min-w-0">
            <h1>Guji beans 250 g</h1>
            <p>EAN-13 · Updated Dec 2, 2026</p>
          </div>
          <div className="qa-acts">
            <Skeleton className="size-9" />
          </div>
        </div>
        <div className="qd-bce-ed">
          <div className="grid gap-px bg-border lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className={cn("bg-background flex flex-col gap-5", CELL_PAD)}>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]">
                <Field label="Title" />
                <Field label="Folder" />
              </div>
              <Field label="Barcode type" />
              <div className="space-y-1.5">
                <Field label="Number or text to encode" />
                <p className="text-xs">
                  12 digits, and the check digit is added, or all 13.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Bar color" />
                <Field label="Background" />
              </div>
              <Slider label="Bar height" value="23 mm" />
              <Slider label="Quiet zone" value="11 modules" />
              <Slider label="Image size" value="511 × 315 px" />
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-medium">Show the digits</p>
                <Skeleton className="h-5 w-9" />
              </div>
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-medium">Rotation</p>
                <Skeleton className="h-9 w-48" />
              </div>
            </div>
            <div
              className={cn(
                "bg-background flex min-w-0 flex-col gap-4",
                CELL_PAD,
              )}
            >
              <Skeleton className="aspect-[530/340] w-full" />
              <p className="text-xs">
                PNG, JPG, WebP, AVIF and BMP 511 × 315 px. SVG, PDF and EPS are
                vectors; scale them in your layout as needed.
              </p>
              <p className="text-xs">
                Scan check passed: a reader decodes the PNG as EAN-13.
              </p>
              <div className="mt-auto grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs">All changes saved</p>
                <Skeleton className="h-10 w-40" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
