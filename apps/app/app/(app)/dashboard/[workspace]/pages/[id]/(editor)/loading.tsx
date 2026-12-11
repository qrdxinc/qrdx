import {
  LoadingRegion,
  Skeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

/**
 * The page editor's skeleton (components/landing/editor/page-editor.tsx,
 * shared with the site, so not rendered here: it would load the whole
 * editor just to be measured). Its shapes, in the editor's own layout: the
 * top row (back, the title field, the type and status, QR code, View live
 * and Publish), Edit/Preview on phones, the tabs, the blocks as one ruled
 * list, Add block, and the phone preview beside them from lg up. The type
 * and status are typical words, measured, never shown.
 */

const BLOCKS = [
  { name: "Profile header", line: true },
  { name: "Form", line: false },
  { name: "Opening hours", line: true },
];

export default function PageEditorLoading() {
  return (
    <LoadingRegion className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Skeleton className="size-9 shrink-0" />
          <Skeleton className="h-10 w-full max-w-96" />
          <p className="hidden shrink-0 text-xs sm:block">Feedback & forms</p>
          <p className="hidden shrink-0 text-xs sm:block">Published · v3</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-20" />
        </div>
      </div>

      <div className="flex gap-1 lg:hidden">
        <Skeleton className="h-8 w-14" />
        <Skeleton className="h-8 w-18" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <Skeleton className="h-10 w-full" />
          <ul className="divide-y border">
            {BLOCKS.map((block) => (
              <li
                className="flex items-center gap-3 px-3 py-3"
                key={block.name}
              >
                <Skeleton className="size-4 shrink-0" />
                <Skeleton className="size-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{block.name}</p>
                  {block.line && <p className="text-xs">Harbor Lane Coffee</p>}
                </div>
                <Skeleton className="h-8 w-28 shrink-0 sm:w-44" />
              </li>
            ))}
          </ul>
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="hidden lg:block">
          <div className="space-y-2">
            {/* The phone (components/mockups/phone-frame.tsx): its body's
                corners in units of its width; data-device keeps them round */}
            <div
              className="mx-auto aspect-[9/19.5] w-full max-w-[340px] [container-type:inline-size]"
              data-device="phone"
            >
              <Skeleton className="size-full rounded-[13.5cqw]" />
            </div>
            <p className="text-center text-xs">
              Live preview. Tap a block to edit it.
            </p>
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
