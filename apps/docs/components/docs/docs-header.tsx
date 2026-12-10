"use client";

import { cn } from "@repo/design-system/lib/utils";
import { usePathname } from "fumadocs-core/framework";
import Link from "fumadocs-core/link";
import { SidebarTabsDropdown } from "fumadocs-ui/components/sidebar/tabs/dropdown";
import { useTabsGroups } from "fumadocs-ui/contexts/tree";
import { useNotebookLayout } from "fumadocs-ui/layouts/notebook";
import { isLayoutTabActive } from "fumadocs-ui/layouts/shared";
import { SidebarLeft } from "iconsax-reactjs";
import { useMemo } from "react";

// The docs' header in the clean look of qrdx.dev's header (.hc-top): one
// 64 px row on the page's glass (logo and "Docs", the search box and Ask AI,
// then Dashboard, GitHub, the theme switch and the sidebar toggle), with
// the sections (Help, Guides, Developers) as a row of sentence-case tabs
// under it, the open one marked with the four corners. It replaces
// fumadocs' notebook header (the layout's `slots.header`,
// components/chat/layout.tsx) and reads the same layout state, so every
// item it had is here: below `lg` the tabs move to the top of the sidebar
// and Dashboard and GitHub into the phone menu, below `md` the search box
// becomes an icon beside Ask AI's and the sidebar's. styles/clean-docs.css
// draws it; the heights are the layout's --fd-header-height. What shows at
// which width is its .dx-lg and .dx-md, not Tailwind's max-lg:hidden: an
// unlayered rule that sets an element's display would beat the utility.

/** The sections as tabs, the open one marked (fumadocs' LayoutHeaderTabs, in links with aria-current). */
function HeaderTabs() {
  const {
    props: { tabs: allTabs },
  } = useNotebookLayout();
  const pathname = usePathname();
  const groups = useTabsGroups(allTabs);
  const tabs = [...groups]
    .reverse()
    .find((group) => typeof group.active?.root !== "string")?.options;
  const typedTabs = useMemo(
    () => allTabs.filter((tab) => typeof tab.$folder?.root === "string"),
    [allTabs],
  );
  // The last tab whose URL matches (a nested tab wins over its parent).
  let selected = -1;
  tabs?.forEach((option, i) => {
    if (isLayoutTabActive(option, pathname)) selected = i;
  });

  return (
    <nav className="dx-tabs dx-lg" data-header-tabs="">
      {typedTabs.length > 0 && (
        <SidebarTabsDropdown className="my-auto p-1" options={typedTabs} />
      )}
      {tabs?.map((option, i) => {
        const {
          title,
          url,
          unlisted,
          props: { className, ...rest } = {},
        } = option;
        const isSelected = selected === i;
        if (unlisted && !isSelected) return null;
        return (
          <Link
            aria-current={isSelected ? "page" : undefined}
            className={cn("dx-tab hc-fc", isSelected && "on", className)}
            href={url}
            key={url}
            {...rest}
          >
            {title}
          </Link>
        );
      })}
    </nav>
  );
}

export function DocsHeader(props: React.ComponentProps<"header">) {
  const {
    slots,
    navItems,
    isNavTransparent,
    props: { tabMode, nav, tabs, sidebar },
  } = useNotebookLayout();
  const { open } = slots.sidebar?.useSidebar?.() ?? {};
  const sidebarCollapsible = sidebar.collapsible ?? true;
  const groups = useTabsGroups(tabs);
  const showTabs = tabMode === "navbar" && groups.length > 0;
  const customItems = navItems.filter((item) => item.type === "custom");
  const iconItems = navItems.filter((item) => item.type === "icon");

  return (
    <header
      id="nd-subnav"
      {...props}
      className={cn(
        "dx-top sticky top-(--fd-docs-row-1) z-10 flex flex-col [grid-area:header]",
        props.className,
      )}
      data-tabs={showTabs ? "" : undefined}
      data-transparent={isNavTransparent && !open}
    >
      <div className="dx-top-bar" data-header-body="">
        <div className="dx-top-start">
          {slots.navTitle && <slots.navTitle className="dx-brand" />}
          {nav?.children}
        </div>
        {slots.searchTrigger && (
          <slots.searchTrigger.full
            className="dx-top-search dx-md"
            hideIfDisabled
          />
        )}
        <div className="dx-top-end">
          {customItems.length > 0 && (
            <div className="flex items-center gap-2 max-lg:hidden">
              {customItems.map((item, i) =>
                item.type === "custom" ? (
                  <div className="contents" key={i}>
                    {item.children}
                  </div>
                ) : null,
              )}
            </div>
          )}
          {iconItems.map((item, i) =>
            item.type === "icon" ? (
              <Link
                aria-label={item.label}
                className="dx-iconb dx-lg"
                external={item.external}
                href={item.url}
                key={i}
                title={typeof item.text === "string" ? item.text : undefined}
              >
                {item.icon}
              </Link>
            ) : null,
          )}
          <div className="flex items-center md:hidden">
            {slots.searchTrigger && (
              <slots.searchTrigger.sm className="dx-iconb" hideIfDisabled />
            )}
            {slots.sidebar && (
              <slots.sidebar.trigger className="dx-iconb">
                <SidebarLeft aria-hidden />
              </slots.sidebar.trigger>
            )}
          </div>
          <div className="flex items-center gap-2 max-md:hidden">
            {slots.themeSwitch && <slots.themeSwitch />}
            {sidebarCollapsible && slots.sidebar && (
              <slots.sidebar.collapseTrigger className="dx-iconb">
                <SidebarLeft aria-hidden />
              </slots.sidebar.collapseTrigger>
            )}
          </div>
        </div>
      </div>
      {showTabs && <HeaderTabs />}
    </header>
  );
}
