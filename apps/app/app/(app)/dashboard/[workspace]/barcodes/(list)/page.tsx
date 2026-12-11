import type { Metadata } from "next";
import { BarcodesListView } from "@/app/(app)/dashboard/barcodes/_components/barcodes-list-view";
import { getAppTranslations } from "@/lib/i18n/app-locale";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("barcodes"),
    robots: { index: false, follow: false },
  };
}

export default async function BarcodesPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ workspace }, query] = await Promise.all([params, searchParams]);
  return <BarcodesListView searchParams={query} slug={workspace} />;
}
