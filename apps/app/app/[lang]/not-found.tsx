import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NotFoundScreen } from "@/components/not-found-screen";

// A 404 under app/[lang]: a first segment that isn't a locale (/pricng),
// or a page that doesn't exist in it (/es/blog).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contentPages.notFound");
  return { title: t("pageTitle"), robots: { index: false } };
}

export default function NotFound() {
  return <NotFoundScreen />;
}
