import type { Metadata } from "next";
import {
  NEW_BUNDLE_INTRO,
  NEW_BUNDLE_TITLE,
  NewBundle,
  newBundleMode,
} from "@/components/community/new-bundle";
import { LICENSE_SHORT } from "@/lib/community/licence";
import { createMetadata } from "@/lib/metadata";

// A direct visit (or a sign-in coming back). From a community page the same
// form opens in a modal instead: see ../@modal/(.)new.
export const metadata: Metadata = {
  ...createMetadata({
    title: "Make a collection or kit | Community",
    description:
      "Group community frames, themes and page templates into a collection, or pair a page template with its look as a kit.",
    path: "/community/new",
  }),
  robots: { index: false, follow: false },
};

export default async function CommunityNewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const mode = newBundleMode((await searchParams).make);

  return (
    <main className="w-full">
      <section className="hc-row">
        <div className="hc-in qx-cm-hero">
          <p className="hc-eye">
            <i aria-hidden className="hc-sq" />
            Community
          </p>
          <h1>{NEW_BUNDLE_TITLE}</h1>
          <p className="qx-cm-lede">{NEW_BUNDLE_INTRO}</p>
          <p className="text-muted-foreground mt-3 text-xs">{LICENSE_SHORT}</p>
        </div>
      </section>
      <section className="hc-row">
        <div className="hc-in qx-cm-form">
          <NewBundle mode={mode} />
        </div>
      </section>
    </main>
  );
}
