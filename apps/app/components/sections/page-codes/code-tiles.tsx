import { cn } from "@repo/design-system/lib/utils";
import { getTranslations } from "next-intl/server";
import { LocaleLink } from "@/components/i18n/locale-link";
import { EASE_CLASS } from "@/components/mockups/motion";
import { CELL_PAD } from "@/components/sections/frame";
import { cellClass, cellLinkClass } from "@/components/sections/tools/cards";
import { OFFICIAL_FRAME_RESOLVER } from "@/lib/community/catalog";
import { localized } from "@/lib/i18n/content-server";
import {
  codeStyles,
  frameName,
  type PageCode,
  pageCodeImage,
  themeName,
} from "@/lib/landing/page-codes";
import { playgroundDesignHref } from "@/lib/playground-style";
import { getQrType } from "@/lib/qr-types-content";

// Sample codes on the generator, industry and placement pages
// (lib/landing/page-codes): real codes in built-in themes, drawn at build
// time (app/sample-codes/[file]) and loaded as lazy <img>s in a fixed
// square, so they cost the first paint nothing and never shift the layout.
// The tiles are cells of a ruled grid, monochrome and without a radius;
// the codes carry the color. A hairline round each code keeps its quiet
// zone's edge on a page of the same color.

export interface CodeTileItem {
  code: PageCode;
  /** Tile name; the code's own label by default. */
  label?: string;
  /** Where the tile goes; the playground with this design by default. */
  href?: string;
}

/**
 * The playground with this code's design and content type, its form filled
 * with QRdx's generic sample for the type (lib/playground-samples.ts), never
 * the code's own content. A theme as it ships travels as `preset`; a theme
 * with a frame added travels as `style`, which carries the frame too.
 */
export function codePlaygroundHref(code: PageCode): string {
  return playgroundDesignHref({
    type: code.type,
    sample: true,
    preset: code.preset,
    design: code.frame === undefined ? undefined : codeStyles(code),
    officialFrames: OFFICIAL_FRAME_RESOLVER,
  });
}

type AltText = (code: PageCode) => string;

/**
 * "Wi-Fi QR code, Harbor theme with a Rounded frame", in the page's
 * language. Theme and frame names are product names and stay English.
 */
async function altText(codes: readonly PageCode[]): Promise<AltText> {
  const types = [...new Set(codes.map((code) => code.type))];
  const [t, names] = await Promise.all([
    getTranslations("pageCodes"),
    localized(
      types.map((type) => ({ type, name: getQrType(type)?.name ?? "QR" })),
    ),
  ]);
  const nameOf = new Map(names.map(({ type, name }) => [type, name]));
  return (code) => {
    const frame = frameName(code);
    const values = {
      type: nameOf.get(code.type) ?? "QR",
      theme: themeName(code) ?? "",
    };
    return frame ? t("altFramed", { ...values, frame }) : t("alt", values);
  };
}

/** A tile is the whole cell: a soft fill on hover, the focus ring inside it. */
const TILE_LINK = cn("flex h-full flex-col gap-3", cellLinkClass);

function CodeTile({
  item,
  heading,
  compact,
  alt,
}: {
  item: CodeTileItem;
  heading: boolean;
  compact: boolean;
  alt: AltText;
}) {
  const { code } = item;
  const image = pageCodeImage(code);
  const label = item.label ?? code.label;
  const frame = frameName(code);
  const Label = heading ? "h3" : "p";
  return (
    // No prefetch: a page of links to the playground bundle.
    <LocaleLink
      href={item.href ?? codePlaygroundHref(code)}
      prefetch={false}
      className={cn(TILE_LINK, compact ? "p-4 md:p-5" : CELL_PAD)}
    >
      <div className="relative aspect-square">
        <img
          src={image.src}
          alt={alt(code)}
          width={image.width}
          height={image.height}
          loading="lazy"
          decoding="async"
          className={cn(
            "absolute inset-[6%] size-[88%] object-contain transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
            EASE_CLASS,
            !image.framed && "ring-1 ring-foreground/10",
          )}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-0.5 text-left">
        {/* Names and themes wrap instead of being cut; a row's tiles
              share its height, so a two-line name never makes them uneven. */}
        <Label className="text-sm font-medium tracking-tight text-pretty break-words text-foreground">
          {label}
        </Label>
        <p className="text-xs text-pretty break-words text-muted-foreground">
          {themeName(code)}
          {frame && !compact ? ` · ${frame}` : ""}
        </p>
      </div>
    </LocaleLink>
  );
}

/**
 * A row of sample codes as a ruled grid: the caller sets the columns and
 * either insets it by the rails (RAIL_INSET) or gives it a hairline border
 * where it floats. `heading`: tile names are h3s (inside a section with an
 * h2). `compact`: smaller cells and captions with the theme only, for the
 * six- and seven-across hub rows.
 */
export async function CodeTiles({
  items,
  label,
  heading = false,
  compact = false,
  fillers,
  className,
}: {
  items: CodeTileItem[];
  /** Accessible name of the list. */
  label: string;
  heading?: boolean;
  compact?: boolean;
  /**
   * Empty cells after the tiles, one per class (say "lg:hidden"), where a
   * row would otherwise be short and show the grid's hairline color.
   */
  fillers?: string[];
  className?: string;
}) {
  const alt = await altText(items.map((item) => item.code));
  return (
    <ul aria-label={label} className={cn("grid gap-px bg-border", className)}>
      {items.map((item) => (
        <li key={item.code.id} className={cn(cellClass, "min-w-0")}>
          <CodeTile item={item} heading={heading} compact={compact} alt={alt} />
        </li>
      ))}
      {fillers?.map((filler) => (
        <li key={filler} aria-hidden="true" className={cn(cellClass, filler)} />
      ))}
    </ul>
  );
}
