import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import type { Metadata } from "next";
import { BlogList } from "@/components/sections/blog/blog-list";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import { baseUrl, createMetadata, siteName } from "@/lib/metadata";
import { getPublishedPosts, rssAlternateTypes, toPostCard } from "./_lib/posts";

const title = "Blog: QR Code Guides, Engineering and Product News";
const description =
  "QR code guides, how QR codes work, honest generator comparisons and product news from the team behind QRdx, the open-source QR code generator.";

export const metadata: Metadata = createMetadata({
  title,
  description,
  path: "/blog",
  ownOgImage: true,
  alternates: { types: rssAlternateTypes },
});

const url = (path: string): string => new URL(path, baseUrl).toString();

export default function BlogPage() {
  const posts = getPublishedPosts().map(toPostCard);

  return (
    <main className="flex w-full min-h-screen flex-col divide-y divide-border">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Blog",
          name: `${siteName} Blog`,
          description,
          url: url("/blog"),
          publisher: {
            "@type": "Organization",
            name: siteName,
            url: url("/"),
            logo: url("/logo.png"),
          },
          blogPost: posts.map((post) => ({
            "@type": "BlogPosting",
            headline: post.title,
            url: url(`/blog/${post.slug}`),
            datePublished: new Date(post.date).toISOString(),
          })),
        }}
      />
      {/* The breadcrumb trail's structured data comes with the hero. */}
      <ToolHero
        pattern="noise"
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
        ]}
        title="Blog"
        intro={[
          "QR code guides, engineering deep dives and product news from QRdx",
        ]}
      />

      <BlogList posts={posts} featureFirst name="Guides and news" />
    </main>
  );
}
