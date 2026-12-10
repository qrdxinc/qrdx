import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountFrame } from "@/components/clean/account-frame";
import { AppMessages } from "@/components/i18n/app-messages";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { ACCOUNT_FLOW_NAMESPACES } from "@/lib/i18n/playground";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("joinWorkspace"),
    robots: { index: false, follow: false },
    // The token is in the URL: never send it on to another site.
    referrer: "no-referrer",
  };
}

export default async function JoinLayout({
  children,
}: {
  children: ReactNode;
}) {
  const back = (await getAppTranslations("app.signIn.signInPage"))(
    "backToQrdx",
  );
  return (
    <AppMessages namespaces={ACCOUNT_FLOW_NAMESPACES}>
      <AccountFrame back={back}>{children}</AccountFrame>
    </AppMessages>
  );
}
