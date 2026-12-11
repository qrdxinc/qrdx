import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { GRID_PAGE_SIZES } from "@/app/(app)/dashboard/_lib/list-paging";
import {
  BarcodesListBody,
  type BarcodesListData,
} from "@/app/(app)/dashboard/barcodes/_components/barcodes-list-view";
import type { BarcodeCard } from "@/app/(app)/dashboard/barcodes/_lib/filters";
import { type BarcodeFormatId, getBarcodeFormat } from "@/lib/barcode/formats";
import { requestWorkspaceSlug } from "@/lib/scope";
import { workspaceHref } from "@/lib/workspace-paths";

/**
 * The barcodes grid's skeleton: the list's own body (barcodes-list-view.tsx)
 * from a sample shaped like the docs' Harbor Lane Coffee barcodes (a dozen
 * products, tickets and asset tags, some in folders), drawn as bars by
 * LoadingRegion's skeleton. Each picture is a blank image of a typical
 * preview's size, wide for a linear barcode and square for a 2D one, so
 * the wells take the room the real pictures do.
 */

const blank = (width: number, height: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`;
const LINEAR = blank(190, 112);
const SQUARE = blank(112, 112);

const card = (
  index: number,
  label: string,
  format: BarcodeFormatId,
  value: string,
  folderName: string | null,
): BarcodeCard => ({
  id: `sample-${index}`,
  label,
  titled: true,
  format,
  formatLabel: getBarcodeFormat(format).label,
  value,
  folderId: folderName ? "sample-folder" : null,
  folderName,
  updatedAt: "2026-11-30T10:00:00.000Z",
  inTrash: false,
  canDelete: true,
  preview: ["aztec", "datamatrix"].includes(format) ? SQUARE : LINEAR,
  imageUrl: "",
});

const SAMPLE: Omit<BarcodesListData, "basePath"> = {
  usage: { plan: "pro", used: 12, limit: null },
  filters: {
    q: "",
    format: null,
    folder: null,
    status: "active",
    page: 1,
    size: GRID_PAGE_SIZES[0],
  },
  folders: [
    { id: "sample-folder", name: "Print runs", depth: 0 },
    { id: "sample-events", name: "Events", depth: 0 },
  ],
  trashCount: 1,
  cards: [
    card(1, "Guji beans 250 g", "ean13", "5601234567892", "Print runs"),
    card(2, "House blend 1 kg", "ean13", "5601234567908", "Print runs"),
    card(3, "Wholesale case, 6 × 1 kg", "itf14", "15601234567899", null),
    card(4, "Gift card, 25 €", "code128", "GC-2026-004417", null),
    card(5, "Latte art night ticket", "aztec", "HARBOR-LANE-0042", "Events"),
    card(6, "Decaf Colombia 250 g", "ean13", "5601234567915", "Print runs"),
    card(7, "Cold brew can, US export", "upca", "085236001236", null),
    card(8, "Drip bags, box of 10", "ean8", "56012347", "Print runs"),
    card(9, "Grinder parts bin", "datamatrix", "HC-EQ-GRD-0031", null),
    card(10, "Espresso machine asset tag", "code39", "HC-EQ-0007", null),
    card(11, "Delivery note, Hotel Lisboa", "pdf417", "HC-DN-2026-1184", null),
    card(12, "Market stall punch card", "codabar", "A40156B", null),
  ],
  total: 12,
  page: 1,
  canWrite: true,
  // A skeleton never listens for the list's keys.
  keyboardShortcuts: false,
};

/**
 * The workspace in the URL, so the sample's links (ranges, lists, the way
 * back) are this workspace's: a skeleton's links are laid out, and Next
 * prefetches links it can see.
 */
const useSlug = () => use(requestWorkspaceSlug()) ?? "sample";

export default function BarcodesLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <BarcodesListBody
        data={{ ...SAMPLE, basePath: workspaceHref(useSlug(), "/barcodes") }}
      />
    </LoadingRegion>
  );
}
