"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { MessageQuestion } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { unreadLabel } from "@/lib/changelog-feed";
import { HELP_LINKS } from "./help-links";
import { useWhatsNew } from "./whats-new";

/**
 * Docs, help and support. "What's new" opens the app's panel (with the
 * unread count) instead of leaving for /changelogs, and the button carries a
 * dot while something is unread.
 */
export function HelpMenu() {
  const t = useTranslations("app.shell.helpMenu");
  const links = useTranslations("app.shell.helpLinks");
  const whatsNew = useWhatsNew();
  const unread = whatsNew?.unread ?? 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={
            unread > 0
              ? t("helpValueNewUpdates", { value: unreadLabel(unread) })
              : t("help")
          }
          className="qa-ib relative"
          size="icon"
          variant="ghost"
        >
          <MessageQuestion aria-hidden />
          {unread > 0 && <span aria-hidden className="qa-dot" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {HELP_LINKS.map(({ id, href, icon: LinkIcon }) =>
          id === "changelog" && whatsNew ? (
            <DropdownMenuItem key={id} onSelect={whatsNew.openPanel}>
              <LinkIcon aria-hidden />
              <span className="flex-1">{links(id)}</span>
              {unread > 0 && (
                <span className="text-primary text-xs font-medium tabular-nums">
                  {unreadLabel(unread)}
                </span>
              )}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem asChild key={id}>
              <Link href={href}>
                <LinkIcon aria-hidden />
                {links(id)}
              </Link>
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
