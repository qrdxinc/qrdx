"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import still from "@/generated/ascii/lost-resolve.still";

const source = () =>
  import("@/generated/ascii/lost-resolve").then((m) => m.default);

/**
 * The scannable "404" code on the not-found page: the real code for
 * /m/lost at error correction H, which survives the hole in the middle
 * where the page writes 404. It resolves once when the page opens, in the
 * order a code is built (generated/ascii/lost-resolve), on a printed sticker
 * that stays white in both themes so a phone can read it. A client
 * component on purpose: when a server component passes the trigger's
 * child, `next dev` sends it as a lazy reference, and the Slot inside
 * @radix-ui/react-tooltip (react-slot 1.2.3) renders nothing for it, so
 * hydration failed and the code disappeared. Built here, the child is a
 * plain element.
 */
export function NotFoundCode({ hint }: { hint: string }) {
  return (
    <Tooltip delayDuration={500}>
      <TooltipTrigger asChild>
        <div className="relative rounded-[28px] bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_30px_60px_-30px_rgba(0,0,0,0.35)] ring-1 ring-black/5">
          <AsciiFrames
            className="text-neutral-950"
            source={source}
            still={still}
          />
          <span className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="font-mono text-3xl leading-none font-semibold tracking-tight text-neutral-950">
              404
            </span>
          </span>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom">{hint}</TooltipContent>
    </Tooltip>
  );
}
