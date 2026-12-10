"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { QRCodeSVG } from "qrdx";
import { QR_DEFAULTS } from "@/lib/qr-image-url";

/**
 * The 404's code, as the marketing site's clean 404 has it: a real code for
 * `href` (this deployment's /m/lost, a page a phone can open), dark on white
 * with its quiet zone, inside the four corner marks, nothing knocked out of
 * it. A link too, so a click goes where a scan does; the hint shows on hover
 * and focus. Static: the page's one idea needs no entrance.
 */
export function LostCode({
  href,
  label,
  hint,
}: {
  href: string;
  /** What the code opens, for screen readers. */
  label: string;
  hint: string;
}) {
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <a className="hc-fc on" href={href}>
          <QRCodeSVG
            aria-label={label}
            bgColor="#ffffff"
            bodyPattern={QR_DEFAULTS.body}
            cornerEyeDotPattern={QR_DEFAULTS.dot}
            cornerEyePattern={QR_DEFAULTS.eye}
            fgColor="#0b0b0c"
            level={QR_DEFAULTS.level}
            margin={2}
            role="img"
            size={260}
            value={href}
          />
        </a>
      </TooltipTrigger>
      <TooltipContent side="bottom">{hint}</TooltipContent>
    </Tooltip>
  );
}
