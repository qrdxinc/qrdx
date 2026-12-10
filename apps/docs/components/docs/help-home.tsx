// Pieces of the help center home (content/docs/help/index.mdx): a search
// box that opens the docs search, and the "Still stuck?" contact block.

import { DiscordLogo } from "@repo/design-system/components/icons";
import Link from "fumadocs-core/link";
import { ArrowRight, Messages2, SearchNormal1, Sms } from "iconsax-reactjs";
import { getTranslations } from "next-intl/server";
import { siteConfig } from "@/config/site";
import { HelpSearchTrigger } from "./help-search-trigger";

/** Large search box: opens the same search dialog as ⌘K. */
export async function HelpSearch() {
  const t = await getTranslations("docs.help");
  return (
    <HelpSearchTrigger className="not-prose dx-bigsearch">
      <SearchNormal1 aria-hidden className="hc-ix" />
      <span className="flex-1">{t("search")}</span>
      <kbd className="dx-kbd dx-md">⌘K</kbd>
    </HelpSearchTrigger>
  );
}

const githubIssues = `${siteConfig.links.github}/issues`;

/**
 * "Still stuck?": the ways to reach a person, in a quiet hairline box. (Its
 * isometric help figure is gone: the clean look puts no drawing beside
 * text.)
 */
export async function StillStuck() {
  const t = await getTranslations("docs.help.stillStuck");
  const email = siteConfig.links.email;
  return (
    <section aria-labelledby="still-stuck" className="not-prose dx-box mt-10">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <h2 className="dx-box-h" id="still-stuck">
            {t("title")}
          </h2>
          <p className="text-sm text-fd-muted-foreground text-pretty">
            {t("body")}
          </p>
        </div>
        <ul className="flex flex-col gap-2.5 text-sm">
          <li>
            <a
              className="inline-flex items-center gap-2 font-medium text-fd-foreground underline decoration-fd-foreground/30 underline-offset-4 hover:decoration-fd-foreground"
              href={`mailto:${email}`}
            >
              <Sms aria-hidden className="size-4 shrink-0" />
              {email}
            </a>
          </li>
          <li className="flex items-start gap-2 text-fd-muted-foreground">
            <Messages2 aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{t("widget")}</span>
          </li>
          <li>
            <a
              className="inline-flex items-center gap-2 text-fd-muted-foreground hover:text-fd-foreground"
              href={siteConfig.links.discord}
              rel="noopener"
              target="_blank"
            >
              <DiscordLogo aria-hidden className="size-4 shrink-0" />
              {t("discord")}
            </a>
          </li>
          <li>
            <a
              className="inline-flex items-center gap-2 text-fd-muted-foreground hover:text-fd-foreground"
              href={githubIssues}
              rel="noopener"
              target="_blank"
            >
              <ArrowRight aria-hidden className="size-4 shrink-0" />
              {t("github")}
            </a>
          </li>
        </ul>
        <Link
          className="text-sm font-medium text-fd-foreground underline decoration-fd-foreground/30 underline-offset-4 hover:decoration-fd-foreground"
          href="/docs/help/contact"
        >
          {t("contact")}
        </Link>
      </div>
    </section>
  );
}
