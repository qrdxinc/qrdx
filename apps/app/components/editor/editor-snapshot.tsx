"use client";

import { unstable_createAdapterProvider as createAdapterProvider } from "nuqs/adapters/custom";
import { DialogActionsProvider } from "@/lib/hooks/use-dialog-actions";
import type { QRStyle } from "@/types/theme";
import ThemeControlPanel, { ControlRail } from "../qr-control-panel";
import QRPreviewPanel from "../qr-preview-panel";
import { ActionBar, MobileActionBar } from "./action-bar";

const NO_PARAMS = new URLSearchParams();

/**
 * The query string as a prerendered page has it: none. The snapshot's tab
 * hooks (lib/hooks/use-controls-tab-from-url.ts) go through nuqs, whose
 * Next.js adapter calls useSearchParams(); on a prerendered page that gives
 * up on server-rendering the snapshot. It never runs in the browser, so it
 * never writes the address.
 */
const NoQueryAdapter = createAdapterProvider(() => ({
  searchParams: NO_PARAMS,
  updateUrl: () => undefined,
  getSearchParamsSnapshot: () => NO_PARAMS,
}));

const ignoreChange = () => undefined;
const ignoreOpen = () => undefined;

/**
 * The editor as it first looks, for the page's server HTML: the real top
 * bar, preview and controls with the default state (or a shared theme's
 * look), so crawlers and the first paint get the editor instead of a
 * skeleton. Shown through ServerSnapshot (components/server-snapshot.tsx)
 * until the live editor takes over in components/editor.tsx.
 *
 * One tree for both layouts: on phones the top bar, the canvas, the
 * controls sheet (the rail's row over the inspector) and the bottom bar
 * stack (Editor's mobile layout); from md up the top bar spans the width,
 * then the rail, the inspector and the canvas, at the resizable panels'
 * default 30/70 split.
 */
export function EditorSnapshot({
  styles,
  sampleSrc,
}: {
  styles: QRStyle;
  /** The sample code as an image file (default look only, see QRPreviewPanel). */
  sampleSrc?: string;
}) {
  return (
    <NoQueryAdapter>
      <DialogActionsProvider>
        <div className="qx-pg-app" data-layout="snapshot">
          <div className="md:hidden">
            <ActionBar layout="mobile" />
          </div>
          <div className="hidden md:block">
            <ActionBar />
          </div>
          <div className="qx-pg-body">
            <div className="hidden md:flex">
              <ControlRail />
            </div>
            <div className="qx-pg-canvas-col md:order-3 md:flex-[70_1_0px]">
              <QRPreviewPanel
                onOpenContent={ignoreOpen}
                sampleSrc={sampleSrc}
                still
                style={styles}
              />
            </div>
            <div
              aria-hidden
              className="qx-pg-handle hidden w-px shrink-0 md:order-2 md:block"
            />
            <div className="qx-pg-sheet md:order-1 md:min-w-[max(20%,22rem)] md:flex-[30_1_0px]">
              <div className="md:hidden">
                <ControlRail orientation="horizontal" />
              </div>
              <ThemeControlPanel onChange={ignoreChange} styles={styles} />
            </div>
          </div>
          <div className="shrink-0 md:hidden">
            <MobileActionBar />
          </div>
        </div>
      </DialogActionsProvider>
    </NoQueryAdapter>
  );
}
