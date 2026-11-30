import { loader } from "fumadocs-core/source";
import { toFumadocsSource } from "fumadocs-mdx/runtime/server";
import {
  blog,
  blogAuthors,
  blogCategories,
  compare,
  customers,
} from "@/.source/server";
import { isPublishedCustomerStory } from "@/lib/customers";

// The marketing pages' MDX content (source.config.ts): comparisons, the blog
// with its categories and authors, and customer stories. Only those pages
// read it; qrdx.dev serves them from the marketing site, and this module
// goes when their copies leave this repo. The app's own collections (legal
// pages, the changelog) are in lib/content-source.ts.

export const compareSource = loader({
  baseUrl: "/compare",
  source: compare.toFumadocsSource(),
});

export const blogSource = loader({
  baseUrl: "/blog",
  source: blog.toFumadocsSource(),
});

// Only the stories of customers published in lib/customers.ts: every
// /customers page and the Open Graph images read this source, so an
// unpublished story is as if it weren't there (no page, no static params).
export const customersSource = loader({
  baseUrl: "/customers",
  source: toFumadocsSource(
    customers.docs.filter((story) => isPublishedCustomerStory(story.info.path)),
    customers.meta,
  ),
});

export const blogCategoriesSource = loader({
  baseUrl: "/blog/category",
  source: blogCategories.toFumadocsSource(),
});

export const blogAuthorsSource = loader({
  baseUrl: "/blog/authors",
  source: blogAuthors.toFumadocsSource(),
});
