import {
  rehypeCodeDefaultOptions,
  remarkSteps,
} from "fumadocs-core/mdx-plugins";
import {
  defineConfig,
  defineDocs,
  frontmatterSchema,
} from "fumadocs-mdx/config";
import jsonSchema from "fumadocs-mdx/plugins/json-schema";
import lastModified from "fumadocs-mdx/plugins/last-modified";
import type { ElementContent } from "hast";
import { z } from "zod";
import { remarkNpmStatus } from "./lib/remark-npm-status";
import { remarkProductFacts } from "./lib/remark-product-facts";
import { gitFileDate } from "./lib/seo-dates";

// The app's MDX collections, read through lib/content-source.ts: the legal
// pages and the changelog. The docs are the docs site's
// (apps/docs/source.config.ts).
export const legal = defineDocs({
  dir: "content/legal",
  docs: {
    schema: frontmatterSchema.extend({
      /**
       * The page's "Last updated" day (YYYY-MM-DD): its last substantive
       * change, set by hand with it. Not git's date: a shallow clone (as on
       * Vercel) dates every file by the clone.
       */
      lastUpdated: z.iso.date(),
    }),
  },
});

export const changelog = defineDocs({
  dir: "content/changelog",
  docs: {
    schema: frontmatterSchema.extend({
      date: z.string(),
      tags: z.array(z.string()).optional(),
      version: z.string().optional(),
      /**
       * npm packages this entry releases. While npm's `latest` is behind one
       * of them, the changelog marks the entry "Coming to npm".
       */
      npm: z
        .array(
          z.object({
            name: z.enum(["qrdx", "@qrdx/cli"]),
            version: z.string(),
          }),
        )
        .optional(),
      /**
       * A 16:9 picture (1600×900): a site path such as
       * /changelog/<slug>/cover.webp, or a media key (lib/media.ts). Entries
       * with one show as cards in the app's sidebar and on /changelogs.
       */
      image: z.string().optional(),
      /** The picture in the dark theme */
      imageDark: z.string().optional(),
      /** What the picture shows */
      imageAlt: z.string().optional(),
      /** A clip's media key (/videos/…, served through lib/media.ts) */
      video: z.string().optional(),
      /** "Try it" in the app's modal; an in-app path */
      cta: z
        .object({
          label: z.string().optional(),
          href: z.string().regex(/^\/(?!\/)/, "an in-app path, like /settings"),
        })
        .optional(),
      /**
       * Opens the entry in the app once by itself, for people who joined
       * before it (components/app-shell/whats-new.tsx). One per release.
       */
      announce: z.boolean().optional(),
    }),
  },
});

export default defineConfig({
  plugins: [
    jsonSchema({
      insert: true,
    }),
    // Each page's "last modified" date comes from git, following moves:
    // fumadocs' own git dates count a moved file as changed (gitFileDate).
    // A Docker build has neither the git binary nor the .git folder (see
    // .dockerignore), so there the dates are left out. The sitemap already
    // handles pages without one.
    lastModified({
      versionControl: async (file) => gitFileDate(file),
    }),
  ],
  mdxOptions: {
    rehypeCodeOptions: {
      lazy: true,
      langs: ["ts", "js", "html", "tsx", "mdx"],
      inline: "tailing-curly-colon",
      themes: {
        // Catppuccin Latte's greens, peaches and pinks are 2.3–3.5:1 on a
        // light code block; GitHub Light Default's code tokens are 4.8–15:1
        // (comments 4.3:1).
        light: "github-light-default",
        dark: "catppuccin-mocha",
      },
      transformers: [
        ...(rehypeCodeDefaultOptions.transformers ?? []),
        {
          name: "@shikijs/transformers:remove-notation-escape",
          code(hast) {
            function replace(node: ElementContent): void {
              if (node.type === "text") {
                node.value = node.value.replace("[\\!code", "[!code");
              } else if ("children" in node) {
                for (const child of node.children) {
                  replace(child);
                }
              }
            }

            replace(hast);
            return hast;
          },
        },
      ],
    },
    remarkCodeTabOptions: {
      parseMdx: true,
    },
    remarkNpmOptions: {
      persist: {
        id: "package-manager",
      },
    },
    remarkPlugins: [remarkProductFacts, remarkNpmStatus, remarkSteps],
  },
});
