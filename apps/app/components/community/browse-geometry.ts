// How a community gallery is laid out (./browse-layout.tsx), shared with its
// skeleton (./community-skeletons.tsx) so the placeholder that shows while a
// gallery loads has the gallery's exact frame. No imports and no
// "use client": the server draws the skeleton, the browser the gallery.

/** Around a gallery: a row of the page's frame. */
export const GALLERY_FRAME = "hc-row";

/**
 * The gallery: the sidebar, then the toolbar and the grid, in the page's
 * column (.hc-in; its row is GALLERY_FRAME), in the clean look
 * (styles/clean-community.css).
 */
export const BROWSE_ROOT = "hc-in flex min-h-[60vh]";

/** The sidebar, on wide screens (a sheet behind "Filters" below lg). */
export const BROWSE_ASIDE = "qx-cm-aside hidden w-60 shrink-0 lg:block";

/** The sidebar's rows: they stay in sight under the pinned tab row. */
export const BROWSE_NAV = "qx-cm-nav space-y-0.5";

/** The toolbar and the grid, which runs to the column's edges. */
export const BROWSE_MAIN = "qx-cm-main";

/**
 * The toolbar: "Filters" (below lg) and the sort menu on the left, the
 * "How to publish" note on the right. Always a button's height, so a
 * toolbar of text alone (Everything's heading) is as tall as one of buttons.
 */
export const BROWSE_TOOLBAR = "qx-cm-toolbar";
