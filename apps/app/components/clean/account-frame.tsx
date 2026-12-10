import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowLeft } from "iconsax-reactjs";
import { QRCodeSVG } from "qrdx";
import type { ReactNode } from "react";
import { QR_DEFAULTS } from "@/lib/qr-image-url";

/**
 * This deployment's home, for the code beside the page: NEXT_PUBLIC_APP_URL
 * is inlined at build, so the server and the browser draw the same code.
 */
function home(): URL | null {
  try {
    return new URL("/", process.env.NEXT_PUBLIC_APP_URL);
  } catch {
    return null;
  }
}

/**
 * The frame of the pages a person passes through on the way into their
 * account: sign-in and its second step, "Confirm it's you", signing out, an
 * app asking for access (OAuth), team invitations and join links, linking a
 * Slack account. The clean look of the public pages (.qx-clean,
 * styles/clean-account.css), light only (lib/clean-pages.ts), in a slim
 * version of the site's header: the logo and the way back. Under it one row
 * of the page's 1312 px column holds two cells that share a hairline: the
 * page's own panel, then a real code for this deployment's home on a grey
 * stage, where the old frame showed one too. On phones the code follows the
 * panel. Server or client: it holds no state, so the client
 * pages (the sign-in panel, two-factor) render it too.
 */
export function AccountFrame({
  back,
  backHref = "/",
  children,
  className,
}: {
  /** The way back's label ("Back to QRdx"). */
  back: string;
  /** Where it goes: the site's home unless the page knows better. */
  backHref?: string;
  children: ReactNode;
  /** More classes on the panel's cell. */
  className?: string;
}) {
  const code = home();
  return (
    <div className={cn(cleanFonts, "qx-clean qx-acct")}>
      <header className="hc-row qx-acct-top">
        <div className="hc-in">
          <a className="hc-brand" href="/">
            <QrdxLogo className="fill-current" />
            QRdx
          </a>
          <a className="hc-b sec sm" href={backHref}>
            <ArrowLeft aria-hidden className="hc-ix" />
            {back}
          </a>
        </div>
      </header>
      <div className="hc-row qx-acct-main">
        <div className="hc-in qx-acct-in">
          <main className={cn("qx-acct-panel", className)}>
            <div className="qx-acct-box">{children}</div>
          </main>
          {code && (
            <aside aria-label={code.host} className="qx-acct-code">
              <div className="hc-fc on">
                <QRCodeSVG
                  aria-label={code.host}
                  bgColor="#ffffff"
                  bodyPattern={QR_DEFAULTS.body}
                  cornerEyeDotPattern={QR_DEFAULTS.dot}
                  cornerEyePattern={QR_DEFAULTS.eye}
                  fgColor="#0b0b0c"
                  level={QR_DEFAULTS.level}
                  margin={2}
                  role="img"
                  size={220}
                  value={code.href}
                />
              </div>
              <p>{code.host}</p>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
