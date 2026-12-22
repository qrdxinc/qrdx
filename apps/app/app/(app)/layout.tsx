import type { Metadata, Viewport } from "next";
import { RootDocument } from "@/components/root-document";
import { rootMetadata, rootViewport } from "@/lib/root-metadata";

// The root layout for every page that isn't translated yet: the signed-in
// app, docs, the playground, hosted pages and the marketing pages not moved
// to app/[lang]. No `[lang]` root param here, so they render in English.
export const metadata: Metadata = rootMetadata();

export const viewport: Viewport = rootViewport;

/**
 * Catalog parts for client components that also render on translated pages
 * (lib/i18n): here they're in English.
 */
const SHARED_CLIENT_MESSAGES = [
  // components/sections/tools/scan-checker.tsx, in the editor's photo check.
  "scanChecker",
  // components/sections/tools/barcode-generator.tsx, in the dashboard.
  "barcodeTool",
  // components/community and its likes, on the community pages.
  "community",
  "editor.hooks.useCommunityThemes",
  // components/limits: plan limit notices.
  "limits",
  // The scans chart's series name (dashboard/codes/_components/scans-chart),
  // on /stats/<token> and in the client portal.
  "app.dashboard.analytics.charts",
  // Words shared across pages: breadcrumbs, the "New" pill
  // (components/new-tag.tsx), the design and create calls to action.
  "common",
  // components/sections/tools/frame-studio.tsx on /frame-studio.
  "frameStudio",
];

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <RootDocument locale="en" messages={SHARED_CLIENT_MESSAGES}>
      {children}
    </RootDocument>
  );
}
