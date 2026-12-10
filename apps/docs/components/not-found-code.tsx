"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { EGG_QR } from "@/components/fx/qr-matrix";

const CODE = EGG_QR.lost;
const N = CODE.length;
/** The quiet zone, in modules. */
const QUIET = 2;
/** The middle cells left blank for the "404" label: [columns, rows] (error correction H repairs them). */
const KNOCKOUT = [11, 5] as const;

/** The dark modules as one path, the knockout left out. */
function modulesPath(): string {
  const [kw, kh] = KNOCKOUT;
  const k0x = Math.floor((N - kw) / 2);
  const k0y = Math.floor((N - kh) / 2);
  let d = "";
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const blank = x >= k0x && x < k0x + kw && y >= k0y && y < k0y + kh;
      if (!blank && CODE[y]?.[x] === "1") {
        d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
      }
    }
  }
  return d;
}

const PATH = modulesPath();
const SPAN = N + QUIET * 2;

/**
 * The scannable "404" code on the not-found page (it opens
 * https://qrdx.dev/m/lost), drawn as plain square modules, dark on white,
 * in the four-corner frame a phone camera draws round a code: no glyphs or
 * pointer effect inside the code. A client component on purpose: when a
 * server component passes the trigger's child, `next dev` sends it as a
 * lazy reference, and the Slot inside @radix-ui/react-tooltip (react-slot
 * 1.2.3) renders nothing for it, so hydration failed and the code
 * disappeared. Built here, the child is a plain element.
 */
export function NotFoundCode() {
  return (
    <Tooltip delayDuration={500}>
      <TooltipTrigger asChild>
        <div className="dx-nfqr hc-fc on">
          <svg
            aria-hidden="true"
            shapeRendering="crispEdges"
            viewBox={`0 0 ${SPAN} ${SPAN}`}
          >
            <rect fill="#fff" height={SPAN} width={SPAN} />
            <path d={PATH} fill="#0b0b0c" />
          </svg>
          <span aria-hidden="true">404</span>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom">Go on, scan it</TooltipContent>
    </Tooltip>
  );
}
