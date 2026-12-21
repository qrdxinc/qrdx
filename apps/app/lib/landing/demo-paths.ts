import { dashboardEntry } from "@/lib/workspace-paths";

// URLs for the public template gallery and demos. Kept free of the template
// registry so the dashboard picker can link to demos without loading it.

/** The public template gallery. */
export const TEMPLATES_PATH = "/templates";

/** Live demo of one template: /templates/<type>/<template id>. */
export function demoPath(type: string, variantId: string): string {
  return `${TEMPLATES_PATH}/${encodeURIComponent(type)}/${encodeURIComponent(variantId)}`;
}

/** Gallery section of a page type: /templates#<type>. */
export function gallerySectionPath(type: string): string {
  return `${TEMPLATES_PATH}#${encodeURIComponent(type)}`;
}

/** The `ref` tag on the "Made with QRdx" badge (lib/analytics/handoff-tags.ts). */
const HOSTED_PAGE_REF = "hosted-page";

/**
 * Where a Free hosted page's "Made with QRdx" badge leads: the QRdx home
 * page, tagged so the visit counts as the badge's. `type` is kept so
 * callers stay the same; the home page is the same for every page type.
 */
export function madeWithQrdxPath(_type: string): string {
  return `/?ref=${HOSTED_PAGE_REF}`;
}

/**
 * The dashboard's "New page" dialog with the type and template preselected
 * (read by app/(app)/dashboard/[workspace]/pages/(list)/page.tsx), in the reader's
 * default workspace.
 */
export function templateStartPath(type: string, variantId: string): string {
  return dashboardEntry("pages", { new: type, template: variantId });
}
