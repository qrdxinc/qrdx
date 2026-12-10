import type { ReactNode } from "react";
import { AccountFrame } from "@/components/clean/account-frame";
import { AppMessages } from "@/components/i18n/app-messages";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { ACCOUNT_FLOW_NAMESPACES } from "@/lib/i18n/playground";

// The consent screen in the person's language (lib/i18n/app-locale.ts), in
// the account pages' clean frame (components/clean/account-frame.tsx).
export default async function AuthorizeLayout({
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
