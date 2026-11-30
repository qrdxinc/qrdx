import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BlogList } from "@/components/sections/blog/blog-list";
import { BlogPrinted } from "@/components/sections/blog/blog-printed";
import { ContentHero } from "@/components/sections/blog/content-hero";
import { isCategorySlug, SLUG_TO_CATEGORY } from "@/lib/blog-constants";
import { blogCategoriesSource } from "@/lib/marketing-content-source";
import { createMetadata } from "@/lib/metadata";
import { buildTimeParams } from "@/lib/static-params";
import {
  getPublishedPosts,
  rssAlternateTypes,
  toPostCard,
} from "../../_lib/posts";

interface PageProps {
  params: Promise<{ slug: string }>;
}

/** Categories with fewer published posts than this are kept out of the index. */
const MIN_POSTS_TO_INDEX = 2;

// Unknown categories render notFound() below (lib/static-params.ts).
export function generateStaticParams() {
  return buildTimeParams(() =>
    Object.keys(SLUG_TO_CATEGORY).map((slug) => ({ slug })),
  );
}

function getCategoryPosts(categoryName: string) {
  return getPublishedPosts().filter(
    (page) => page.data.category === categoryName,
  );
}

export default async function BlogCategoryPage({ params }: PageProps) {
  const { slug } = await params;

  if (!isCategorySlug(slug)) {
    notFound();
  }

  const categoryPage = blogCategoriesSource.getPage([slug]);
  const headerTitle = categoryPage?.data.title ?? SLUG_TO_CATEGORY[slug];
  const headerDescription = categoryPage?.data.description ?? "";

  const filteredPosts = getCategoryPosts(SLUG_TO_CATEGORY[slug]).map(
    toPostCard,
  );
  const [t, tCommon] = await Promise.all([
    getTranslations({ locale: "en", namespace: "contentPages.blog" }),
    getTranslations({ locale: "en", namespace: "common" }),
  ]);

  return (
    <main className="flex w-full min-h-screen flex-col divide-y divide-border">
      <ContentHero
        below={<BlogPrinted />}
        crumbs={[
          { name: tCommon("home"), path: "/" },
          { name: t("title"), path: "/blog" },
          { name: headerTitle, path: `/blog/category/${slug}` },
        ]}
        intro={headerDescription || undefined}
        title={headerTitle}
      />

      <BlogList name={t("listName")} posts={filteredPosts} />
    </main>
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;

  if (!isCategorySlug(slug)) {
    notFound();
  }

  const categoryPage = blogCategoriesSource.getPage([slug]);
  const title = `Blog: ${categoryPage?.data.title ?? SLUG_TO_CATEGORY[slug]}`;
  const description = categoryPage?.data.description;
  const postCount = getCategoryPosts(SLUG_TO_CATEGORY[slug]).length;

  return createMetadata({
    title,
    description,
    path: `/blog/category/${slug}`,
    ownOgImage: true,
    alternates: { types: rssAlternateTypes },
    ...(postCount < MIN_POSTS_TO_INDEX && {
      robots: { index: false, follow: true },
    }),
  });
}
