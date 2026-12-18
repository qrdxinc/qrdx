"use client";

import { Close as X } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import { Card } from "@repo/design-system/components/ui/card";
import { ProfileAdd } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSpotlightsSeen } from "@/components/app-shell/feature-spotlight";

/**
 * Home side card for solo workspace owners once they have created their first
 * dynamic QR code or received their first real scan: makes inviting teammates
 * easy to discover, and remembers dismissal in spotlightsSeen.
 */
export function TeamInviteCard({
  href,
  hasScans,
}: {
  href: string;
  hasScans: boolean;
}) {
  const t = useTranslations("app.dashboard.home.teamInviteCard");
  const spotlights = useSpotlightsSeen();
  const [hidden, setHidden] = useState(false);

  if (!spotlights || hidden || spotlights.seen.has("home-team-invite")) {
    return null;
  }

  return (
    <Card className="relative gap-3 p-5 shadow-none">
      <Button
        aria-label={t("hide")}
        className="text-muted-foreground absolute top-2 inset-e-2"
        onClick={() => {
          setHidden(true);
          spotlights.markSeen("home-team-invite");
        }}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <X aria-hidden />
      </Button>
      <div className="space-y-1 pe-6">
        <h2 className="text-sm font-semibold tracking-tight">{t("title")}</h2>
        <p className="text-muted-foreground text-sm text-pretty">
          {hasScans ? t("bodyAfterScan") : t("body")}
        </p>
      </div>
      <div>
        <Button asChild size="sm" variant="outline">
          <Link href={href}>
            <ProfileAdd aria-hidden />
            {t("cta")}
          </Link>
        </Button>
      </div>
    </Card>
  );
}
