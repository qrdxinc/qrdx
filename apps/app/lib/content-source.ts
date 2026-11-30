import { type InferPageType, loader } from "fumadocs-core/source";
import { changelog, legal } from "@/.source/server";

// The app's MDX content (source.config.ts): the legal pages and the
// changelog, which the dashboard's "What's new" reads. The marketing pages'
// collections (the blog, comparisons and customer stories) are in
// lib/marketing-content-source.ts. The docs are the docs site's (apps/docs).

export const legalSource = loader({
  baseUrl: "/legal",
  source: legal.toFumadocsSource(),
});

export const changelogSource = loader({
  baseUrl: "/changelogs",
  source: changelog.toFumadocsSource(),
});

/** A legal page's Open Graph image, served by app/og/legal/[...slug]. */
export function getLegalPageImage(page: InferPageType<typeof legalSource>) {
  const segments = [...page.slugs, "image.png"];

  return {
    segments,
    url: `/og/legal/${segments.join("/")}`,
  };
}
