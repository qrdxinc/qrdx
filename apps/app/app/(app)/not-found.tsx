import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NotFoundScreen } from "@/components/not-found-screen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contentPages.notFound");
  return { title: t("pageTitle"), robots: { index: false } };
}

export default function NotFound() {
  return <NotFoundScreen />;
}
