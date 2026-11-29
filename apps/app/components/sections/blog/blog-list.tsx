import { SectionStrip } from "@/components/sections/section-strip";
import { BlogCard } from "./blog-card";
import { BlogCategories } from "./blog-categories";

interface BlogPost {
  slug: string;
  title: string;
  description: string;
  date: string;
  author: {
    name: string;
    avatar: string;
  }[];
  category: string;
  image: string;
  imageAlt?: string;
}

interface BlogListProps {
  posts: BlogPost[];
  /** The short name on the list's opening strip ("Guides and news"). */
  name: string;
  showCategories?: boolean;
  /** Render the first post as a full-width featured card */
  featureFirst?: boolean;
}

/**
 * The posts as one ruled grid, rail to rail, under the strip that names the
 * list and the row of categories. The cells draw their own right and bottom
 * hairlines (a post left alone on the last row keeps its size, with nothing
 * drawn beside it); the grid's last line overlaps the next section's.
 */
export function BlogList({
  posts,
  name,
  showCategories = true,
  featureFirst = false,
}: BlogListProps) {
  return (
    <section aria-label={name} className="flex w-full flex-col">
      <SectionStrip label={name} />
      {showCategories && (
        <div className="border-b border-border px-10 py-6">
          <BlogCategories />
        </div>
      )}

      {posts.length === 0 ? (
        <p className="px-10 py-20 text-center text-muted-foreground">
          No posts in this category yet.
        </p>
      ) : (
        <div className="mx-6 -mb-px grid grid-cols-1 border-l sm:grid-cols-2 md:grid-cols-3">
          {posts.map((post, index) => (
            <BlogCard
              key={post.slug}
              title={post.title}
              description={post.description}
              slug={post.slug}
              date={post.date}
              author={post.author}
              image={post.image}
              imageAlt={post.imageAlt}
              featured={featureFirst && index === 0}
              priority={index < (featureFirst ? 1 : 3)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
