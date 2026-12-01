// Examples on marketing and docs pages open the playground with what they
// show: every docs catalogue tile and the /ai/art cards. Pages whose own
// client code builds a link pack the style without the validator (to keep
// the validator out of their scripts), so each look is decoded here the way
// the playground decodes it. The home page's examples are the marketing
// site's.

import { tilesFor } from "@repo/docs-assets/qr-catalog-tiles";
import { describe, expect, it } from "vitest";
import {
  EXAMPLES as ART_EXAMPLES,
  artExampleHref,
} from "@/components/sections/ai-art/vector-art-examples";
import { showcaseThemeStyles } from "@/lib/landing/showcase-styles";
import { parsePlaygroundParams, playgroundHref } from "@/lib/playground-links";
import { decodeStyleParam } from "@/lib/playground-style";
import {
  type LinkableStyle,
  packStyleParam,
} from "@/lib/playground-style-pack";

const read = (href: string) => {
  const url = new URL(href, "https://qrdx.dev");
  const params = parsePlaygroundParams(url.search, url.hash);
  return { path: url.pathname, params, design: decodeStyleParam(params.style) };
};

// The docs site (apps/docs) links each tile of its style catalogue
// (/docs/styles) as its option on plain square shapes, packed without the
// validator: every tile's option must survive the playground's decoder.
describe("docs style catalogue", () => {
  it.each(["body", "eye", "dot", "frame"] as const)(
    "every %s tile opens its option in the playground",
    (kind) => {
      for (const tile of tilesFor(kind)) {
        const { bodyPattern, cornerEyePattern, cornerEyeDotPattern, frame } =
          tile.props;
        const look = {
          bodyPattern,
          cornerEyePattern,
          cornerEyeDotPattern,
          ...(frame && { frame: frame as LinkableStyle["frame"] }),
        };
        const { path, design } = read(
          playgroundHref({ style: packStyleParam(look) }),
        );
        expect(path).toBe("/playground");
        expect(design?.styles, tile.id).toEqual(look);
      }
    },
  );
});

describe("/ai/art Logo QR and Image QR cards", () => {
  it("open the Art tab in their mode, on the example's look", () => {
    for (const example of ART_EXAMPLES) {
      const { params, design } = read(artExampleHref(example));
      expect(params, example.title).toMatchObject({
        tab: "art",
        art: example.mode,
      });
      expect(design?.styles, example.title).toEqual(
        showcaseThemeStyles(example.style),
      );
    }
  });
});
