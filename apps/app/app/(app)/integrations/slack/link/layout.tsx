import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountFrame } from "@/components/clean/account-frame";

export const metadata: Metadata = {
  title: "Link your Slack account",
  robots: { index: false, follow: false },
  // The token is in the URL: never send it on to another site.
  referrer: "no-referrer",
};

export default function SlackLinkLayout({ children }: { children: ReactNode }) {
  return <AccountFrame back="Back to QRdx">{children}</AccountFrame>;
}
