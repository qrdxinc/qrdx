import type { Metadata } from "next";
import { ClientMessages } from "@/components/i18n/client-messages";
import { SCENES_EMBED_MESSAGES } from "@/components/scene/page-messages";
import { SceneEmbed } from "@/components/scene/qr-scenes-embed";
import { requireLocale } from "@/lib/i18n/server";

// A scene for other sites to frame (the share sheet's "Embed on your site"):
// the stage only, turned by a click or Space, with a small link back. The
// scene and the link come from the address (?scene…#link=…), read in the
// browser, so the page renders on demand and is never indexed. It's the one
// page other sites may frame (next.config.ts, @repo/next-config/csp), at
// /sekai/embed and in every language at /<lang>/sekai/embed
// (packages/i18n/localized-paths.json).

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "QR Sekai",
  robots: { index: false, follow: false },
};

export default async function QrScenesEmbedPage() {
  // A first segment that isn't a language is a 404 here, as on every page
  // under app/[lang]
  await requireLocale();
  return (
    <ClientMessages namespaces={SCENES_EMBED_MESSAGES}>
      {/* Nothing here is tracked, so there's nothing to ask consent for */}
      <style>{`section[aria-labelledby="cookie-banner-title"]{display:none!important}`}</style>
      <SceneEmbed />
    </ClientMessages>
  );
}
