import { GITHUB_REPO_URL } from "@repo/config";
import { GithubLogo } from "@repo/design-system/components/icons";
import type { BaseLayoutProps, LinkItemType } from "fumadocs-ui/layouts/shared";
import { DashboardLink } from "@/components/docs/docs-header-links";
import { QrdxLogo } from "@/components/qrdx-logo";

/**
 * The mark as qrdx.dev's header draws it: still, in the blue (the kit's
 * .hc-brand). The morphing mark looped forever beside the reading column;
 * a persistent element doesn't loop.
 */
export const logo = <QrdxLogo aria-hidden className="fill-current" />;

/**
 * The header's right-hand items: the Dashboard button (primary, into the
 * main app) and the repository. On wide screens fumadocs' notebook header
 * shows them; below `lg` the Dashboard button sits at the top of the menu
 * and GitHub in its footer, with the theme switch.
 */
export function headerLinks({
  dashboard,
  github,
}: {
  dashboard: string;
  github: string;
}): LinkItemType[] {
  return [
    {
      type: "custom",
      children: <DashboardLink label={dashboard} />,
    },
    {
      type: "icon",
      url: GITHUB_REPO_URL,
      external: true,
      text: github,
      label: github,
      icon: <GithubLogo />,
    },
  ];
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <>
          {logo}
          <span>QRdx</span>
        </>
      ),
    },
  };
}
