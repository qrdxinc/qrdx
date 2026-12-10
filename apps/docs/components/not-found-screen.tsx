import { ArrowRight, Book1, Home2 } from "iconsax-reactjs";
import { NotFoundCode } from "@/components/not-found-code";
import { ZoneLink as Link } from "@/components/zone-link";
import { TrackOnMount } from "@/lib/analytics/react";
import { playgroundHref, withHandoffRef } from "@/lib/playground-links";

/**
 * The 404 screen for URLs outside the docs (app/not-found.tsx), as the
 * site's not-found page draws it: the scannable code in its frame on the
 * quiet grey beside the words and the ways back, in one ruled row
 * (styles/clean-docs.css .dx-nfroot). Nothing behind the text.
 */
export function NotFoundScreen() {
  return (
    <main className="dx-nfroot">
      <TrackOnMount event="404_viewed" props={{ area: "site" }} />
      <div className="hc-row hc-rule-t">
        <div className="hc-in dx-nfgrid">
          <div className="dx-nfcode">
            <NotFoundCode />
          </div>
          <div className="dx-nftext">
            <p className="dx-eye">
              <span aria-hidden className="hc-sq" />
              404
            </p>
            <h1>This page could not be found</h1>
            <p className="hc-lede">
              The link may be broken or the page moved. Scan the code. Or pick a
              way back below.
            </p>
            <div className="hc-btns">
              <Link className="hc-b pri" href="/">
                <Home2 aria-hidden className="hc-ix" />
                Go home
              </Link>
              <Link
                className="hc-b sec"
                href={withHandoffRef(playgroundHref(), "not-found")}
              >
                Open the playground
                <ArrowRight aria-hidden className="hc-ix go" />
              </Link>
              <Link className="hc-b sec" href="/docs">
                <Book1 aria-hidden className="hc-ix" />
                Docs
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
