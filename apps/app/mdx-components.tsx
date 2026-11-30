import defaultMdxComponents from "fumadocs-ui/mdx";
import type { MDXComponents } from "mdx/types";
import { IfAvailable } from "@/components/mdx/if-available";

// The components the app's MDX uses: the legal pages (source.config.ts). The
// docs have their own (apps/docs/mdx-components.tsx).
export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    IfAvailable,
    ...components,
  };
}

// fumadocs-ui/mdx augments "mdx/types.js" with React's JSX namespace.
declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
