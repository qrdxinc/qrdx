import Link from "fumadocs-core/link";
import { findPath, type Root } from "fumadocs-core/page-tree";
import { Fragment, type ReactNode } from "react";

interface Crumb {
  name: ReactNode;
  url?: string;
}

/**
 * The section a page sits in (its root folder: Help, Guides or
 * Developers), then the folders inside it, from the page tree. A folder
 * whose index is the page itself isn't repeated.
 */
export function eyebrowItems(tree: Root, url: string): Crumb[] {
  const path = findPath(
    tree.children,
    (node) => node.type === "page" && node.url === url,
  );
  if (!path) return [];
  const items: Crumb[] = [];
  for (let i = 0; i < path.length; i++) {
    const node = path[i];
    if (node.type !== "folder") continue;
    if (node.index === path[i + 1]) continue;
    items.push({ name: node.name, url: node.index?.url });
  }
  return items;
}

/**
 * Above a page's title, as the site's eyebrow: the blue square, then the
 * section in mono uppercase ink and the folders inside it in grey, apart by
 * a slanted hairline. Nothing on the docs home, which is in no section.
 */
export function PageEyebrow({ tree, url }: { tree: Root; url: string }) {
  const items = eyebrowItems(tree, url);
  if (items.length === 0) return null;
  const [section, ...rest] = items;
  return (
    <p className="not-prose dx-eye">
      <span aria-hidden className="hc-sq" />
      {section.url ? (
        <Link href={section.url}>{section.name}</Link>
      ) : (
        <span className="dx-eye-sec">{section.name}</span>
      )}
      {rest.map((item) => (
        <Fragment key={item.url ?? String(item.name)}>
          <i aria-hidden />
          {item.url ? (
            <Link href={item.url}>{item.name}</Link>
          ) : (
            <span>{item.name}</span>
          )}
        </Fragment>
      ))}
    </p>
  );
}
