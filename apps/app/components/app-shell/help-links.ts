import { Book1, type Icon, Lifebuoy, Sms, Star } from "iconsax-reactjs";

/**
 * The Help menu and the ⌘K "Help" group. Each link's name is
 * app.shell.helpLinks.<id>; `keywords` (English, with the English name)
 * keep ⌘K's search working in every language.
 */
export interface HelpLink {
  id: "docs" | "help" | "changelog" | "support";
  href: string;
  icon: Icon;
  keywords: string[];
}

export const HELP_LINKS: readonly HelpLink[] = [
  {
    id: "docs",
    href: "/docs",
    icon: Book1,
    keywords: ["docs", "documentation", "guides", "api reference"],
  },
  {
    id: "help",
    href: "/docs/help",
    icon: Lifebuoy,
    keywords: ["help center", "faq", "how to", "questions"],
  },
  {
    id: "changelog",
    href: "/changelogs",
    icon: Star,
    keywords: ["what's new", "changelog", "releases", "updates"],
  },
  {
    id: "support",
    href: "/docs/help/contact",
    icon: Sms,
    keywords: ["contact support", "email", "bug", "problem"],
  },
];
