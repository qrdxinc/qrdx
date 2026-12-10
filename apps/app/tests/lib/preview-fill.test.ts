// A community page template's previews show example content where the
// template holds neutral samples (lib/landing/preview-fill.ts): the same
// example for the same template every time, never over text the publisher
// kept, for every kind of block that has sample text, and without touching
// what's stored. Pure: no database.
import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  revalidateTag: vi.fn(),
}));

import { sampleText } from "@/lib/community/page-samples";
import { SAMPLE_LINK, scrubPageContent } from "@/lib/community/page-template";
import { listBlocks } from "@/lib/landing/blocks";
import { buildDemoContent, listTemplateDemos } from "@/lib/landing/demo";
import {
  fillTemplatePreview,
  templateExample,
} from "@/lib/landing/preview-fill";
import { buildTemplateContent } from "@/lib/landing/templates";
import { TEMPLATE_MEDIA_PATH } from "@/lib/landing/templates/media";
import type { LandingBlock, LandingPageContent } from "@/types/landing";

const scrubbed = (type: string, variant: string, keep?: string[]) =>
  scrubPageContent(buildTemplateContent(type, variant), { keep });

/** The value at "items.0.label" in a block's props. */
function at(block: LandingBlock | undefined, path: string): unknown {
  let value: unknown = block?.props;
  for (const part of path.split(".")) {
    value = (value as Record<string, unknown> | undefined)?.[part];
  }
  return value;
}

/** Every string in `value`. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(strings);
  }
  return [];
}

describe("template preview fill", () => {
  it("shows the template a QRdx template is named after", () => {
    const { content } = scrubbed("booking", "clinic");
    expect(content.blocks[0]?.props.title).toBe("Your name");
    const shown = fillTemplatePreview(content, {
      pageType: "booking",
      seed: "pt_1",
      name: "Appointments: Clinic",
    });
    const own = buildDemoContent("booking", "clinic");
    expect(shown.blocks[0]?.props.title).toBe(own.blocks[0]?.props.title);
    expect(shown.blocks[0]?.props.title).not.toBe("Your name");
  });

  it("is the same every time for the same template", () => {
    const { content } = scrubbed("links", "creator");
    const options = { pageType: "links", seed: "it_42", name: "My links" };
    expect(fillTemplatePreview(content, options)).toEqual(
      fillTemplatePreview(content, options),
    );
  });

  it("varies between templates whose names don't pick one", () => {
    const { content } = scrubbed("links", "creator");
    const titles = new Set(
      Array.from(
        { length: 12 },
        (_, index) =>
          fillTemplatePreview(content, {
            pageType: "links",
            seed: `it_${index}`,
          }).blocks[0]?.props.title,
      ),
    );
    expect(titles.size).toBeGreaterThan(1);
  });

  it("never changes text the publisher kept", () => {
    const original = buildTemplateContent("booking", "clinic");
    const header = original.blocks[0];
    if (header?.type !== "header") throw new Error("no header");
    const { content } = scrubPageContent(original, {
      keep: [`${header.id}:title`],
    });
    expect(content.blocks[0]?.props.title).toBe(header.props.title);
    // Named after another template: everything else shows the salon's.
    const shown = fillTemplatePreview(content, {
      pageType: "booking",
      seed: "x",
      name: "Appointments: Salon",
    });
    expect(shown.blocks[0]?.props.title).toBe(header.props.title);
    expect(shown.blocks[0]?.props.subtitle).toBe(
      buildDemoContent("booking", "salon").blocks[0]?.props.subtitle,
    );
  });

  it("leaves the stored template as it is", () => {
    const { content } = scrubbed("menu", "cafe");
    const before = structuredClone(content);
    fillTemplatePreview(content, { pageType: "menu", seed: "s", name: "Café" });
    expect(content).toEqual(before);
  });

  it("keeps links on example.com and puts back only QRdx's own pictures", () => {
    for (const { template, variant } of listTemplateDemos()) {
      const { content } = scrubPageContent(
        buildTemplateContent(template.type, variant.id),
      );
      const shown = fillTemplatePreview(content, {
        pageType: template.type,
        seed: variant.id,
      });
      for (const value of strings(shown)) {
        if (!/^https?:\/\//.test(value)) continue;
        const url = new URL(value);
        const ours = url.pathname.startsWith(TEMPLATE_MEDIA_PATH);
        const sample = value.startsWith(SAMPLE_LINK);
        const kind =
          /^(apps\.apple\.com|play\.google\.com|www\.youtube\.com)$/.test(
            url.hostname,
          );
        expect(
          ours || sample || kind,
          `${template.type}/${variant.id}: ${value}`,
        ).toBe(true);
      }
    }
  });

  it("puts a picture in a slot the scrub emptied", () => {
    const demos = listTemplateDemos().filter(({ template, variant }) =>
      buildDemoContent(template.type, variant.id).blocks.some(
        (block) => block.type === "header" && block.props.avatar,
      ),
    );
    expect(demos.length).toBeGreaterThan(0);
    const [demo] = demos;
    if (!demo) return;
    const { content } = scrubPageContent(
      buildTemplateContent(demo.template.type, demo.variant.id),
    );
    const header = content.blocks.find((block) => block.type === "header");
    expect(header?.props.avatar).toBeUndefined();
    const shown = fillTemplatePreview(content, {
      pageType: demo.template.type,
      name: `${demo.template.label}: ${demo.variant.name}`,
    });
    const avatar = shown.blocks.find((block) => block.type === "header")?.props
      .avatar as { url: string } | undefined;
    expect(avatar?.url).toContain(TEMPLATE_MEDIA_PATH);
    expect(avatar?.url).toMatch(/\.sm\.webp$|\.svg$/);
  });

  it("shows an example for every kind of block that has sample text", () => {
    // Every block of every QRdx template, scrubbed on its own on a page of
    // another type: the fill finds an example for each of its samples.
    const inTemplates = new Set<string>();
    const withText = new Set<string>();
    for (const { template, variant } of listTemplateDemos()) {
      for (const block of buildTemplateContent(template.type, variant.id)
        .blocks) {
        inTemplates.add(block.type);
        const page: LandingPageContent = {
          ...buildTemplateContent("custom"),
          blocks: [block],
        };
        const { content, fields } = scrubPageContent(page);
        const shown = fillTemplatePreview(content, {
          pageType: "custom",
          seed: `${template.type}/${variant.id}`,
        });
        for (const field of fields) {
          if (!field.sample) continue; // an empty sample shows nothing
          withText.add(block.type);
          const path = field.id.slice(field.id.indexOf(":") + 1);
          expect(
            at(shown.blocks[0], path),
            `${template.type}/${variant.id} ${block.type} ${path}`,
          ).not.toBe(field.sample);
        }
      }
    }
    // Every registered block is in some template, except those without
    // text of their own.
    for (const definition of listBlocks()) {
      if (!inTemplates.has(definition.type)) {
        expect(["spacer", "page-settings"]).toContain(definition.type);
      }
    }
    expect(withText.size).toBeGreaterThan(15);
  });

  it("knows the scrub's samples", () => {
    expect(sampleText("header", "title", "", ["title"])).toBe("Your name");
    expect(
      sampleText("form", "options", "options", ["fields", "0", "options", "1"]),
    ).toBe("Option 2");
    expect(
      sampleText("details", "value", "items", ["items", "0", "value"]),
    ).toBe("Text");
  });

  it("names the example from a card or an item page", () => {
    expect(
      templateExample({
        id: null,
        slug: "booking-clinic",
        name: "Appointments: Clinic",
        description: null,
        page: { type: "booking" },
      }),
    ).toEqual({
      pageType: "booking",
      seed: "booking-clinic",
      name: "Appointments: Clinic",
      description: null,
    });
    expect(
      templateExample({ id: "a", slug: "b", name: "c", description: null }),
    ).toBeUndefined();
  });
});
