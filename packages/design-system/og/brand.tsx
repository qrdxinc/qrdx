import { readFile } from "node:fs/promises";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { OG_FONT_FACES, ogFontPath } from "./font-files";

// QRdx's Open Graph images: the brand frame (mark, wordmark, title, footer)
// that every page's og:image is drawn in, shared by QRdx's apps. It's the
// clean look of the public pages (styles/clean.css): white, the frame's
// hairline column with a small outlined square at each crossing, Funnel
// Display for the title, Funnel Sans for the line under it, Fragment Mono
// uppercase for the eyebrow and the captions, and one blue (the mark and the
// eyebrow's square). No washes, pills, radius or shadows.

export const ogSize = { width: 1200, height: 630 };

/** The QRdx mark (a 256 × 256 viewBox). */
export const QRDX_LOGO_PATH =
  "M0 49.78C0 22.285 22.285 0 49.78 0H76.285C84.14 0 90.505 6.37 90.505 14.22C90.505 22.07 84.135 28.44 76.285 28.44H49.78C38 28.44 28.445 37.99 28.445 49.775V76.28C28.445 84.135 22.075 90.5 14.225 90.5C6.375 90.5 0 84.14 0 76.285V49.78ZM165.495 14.22C165.495 6.37 171.865 0 179.715 0H206.22C233.715 0 256 22.285 256 49.78V76.285C256 84.14 249.635 90.505 241.78 90.505C233.925 90.505 227.56 84.135 227.56 76.285V49.78C227.56 38 218.01 28.445 206.225 28.445H179.72C171.865 28.445 165.495 22.075 165.495 14.22ZM14.22 165.495C22.075 165.495 28.44 171.86 28.44 179.715V206.22C28.44 218 37.99 227.555 49.775 227.555H76.28C84.135 227.555 90.5 233.925 90.5 241.775C90.5 249.63 84.13 255.995 76.28 255.995H49.78C22.285 256 0 233.715 0 206.22V179.715C0 171.865 6.37 165.495 14.22 165.495ZM241.78 165.495C249.635 165.495 256 171.86 256 179.715V206.22C256 233.71 233.715 256 206.22 256H179.715C171.86 256 165.495 249.635 165.495 241.78C165.495 233.925 171.865 227.56 179.715 227.56H206.22C218 227.56 227.555 218.01 227.555 206.225V179.72C227.555 171.865 233.925 165.495 241.78 165.495ZM99.555 56.89H56.89V99.555H99.555V156.445H56.89V199.11H99.555V156.445H156.445V199.11H199.11V156.445H156.445V99.555H199.11V56.89H156.445V99.555H99.555V56.89Z";

// The clean tokens (styles/clean.css, light: the cards are always light).
const INK = "#0B0B0C";
const INK2 = "#3A3A40";
const MUTE = "#62626A";
const LINE = "#E2E2E4";
const NODE = "#C4C4CA";
const BLUE = "#155DFC";

const DISPLAY = "Funnel Display";
const SANS = "Funnel Sans";
const MONO = "Fragment Mono";

/**
 * The cards' faces (font-files.ts OG_FONT_FACES): Funnel Display, Funnel
 * Sans and Fragment Mono, then Geist for the letters they lack (Cyrillic).
 * Falls back to the built-in font if the files can't be read.
 */
export async function loadOgFonts() {
  try {
    return await Promise.all(
      OG_FONT_FACES.map(async ({ file, name, weight }) => ({
        name,
        data: await readFile(ogFontPath(file)),
        weight,
      }))
    );
  } catch (error) {
    console.error("OG image: failed to load the fonts", error);
  }
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

// The frame, in pixels of the 1200 × 630 card: the column's two sides, and
// the lines under the top row and over the bottom row, 2 px so they hold up
// when a feed shows the card at half size.
const SIDE = 56;
const TOP = 120;
const BOTTOM = 510;
const RULE = 2;
const PAD = 48;

const line = (style: Record<string, number | string>) => (
  <div style={{ position: "absolute", backgroundColor: LINE, ...style }} />
);

/** The small outlined square where two of the frame's lines cross. */
const node = (x: number, y: number) => (
  <div
    style={{
      position: "absolute",
      left: x - 6,
      top: y - 6,
      width: 12,
      height: 12,
      backgroundColor: "#FFFFFF",
      border: `${RULE}px solid ${NODE}`,
    }}
  />
);

/** A caption in the frame's rows: Fragment Mono, uppercase. */
const caption = {
  fontFamily: MONO,
  fontSize: 18,
  letterSpacing: 1.4,
  textTransform: "uppercase" as const,
  color: MUTE,
};

interface FrameProps {
  /** The eyebrow over the title: the blue square and a mono label. */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Bottom row, left and right. */
  footer?: ReactNode;
  footerEnd?: ReactNode;
  /** A picture at the end of the top row, level with the wordmark. */
  mark?: ReactNode;
}

/** The card: the frame, the wordmark row, the title block and the captions row. */
function Frame({
  eyebrow,
  title,
  description,
  footer,
  footerEnd,
  mark,
}: FrameProps) {
  const width = ogSize.width - 2 * SIDE - RULE;
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: "100%",
        height: "100%",
        backgroundColor: "#FFFFFF",
        color: INK,
        fontFamily: SANS,
      }}
    >
      {line({ left: SIDE - RULE / 2, top: 0, width: RULE, height: "100%" })}
      {line({
        right: SIDE - RULE / 2,
        top: 0,
        width: RULE,
        height: "100%",
      })}
      {line({ left: 0, top: TOP - RULE / 2, width: "100%", height: RULE })}
      {line({ left: 0, top: BOTTOM - RULE / 2, width: "100%", height: RULE })}
      {node(SIDE, TOP)}
      {node(ogSize.width - SIDE, TOP)}
      {node(SIDE, BOTTOM)}
      {node(ogSize.width - SIDE, BOTTOM)}

      <div
        style={{
          display: "flex",
          position: "absolute",
          left: SIDE + RULE / 2,
          top: 0,
          width,
          height: TOP - RULE / 2,
          padding: `0 ${PAD}px`,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="44" height="44" viewBox="0 0 256 256" fill={BLUE}>
            <path d={QRDX_LOGO_PATH} />
          </svg>
          <span
            style={{
              fontFamily: DISPLAY,
              fontSize: 40,
              fontWeight: 500,
              letterSpacing: -1,
            }}
          >
            QRdx
          </span>
        </div>
        {mark ? <div style={{ display: "flex" }}>{mark}</div> : null}
      </div>

      <div
        style={{
          display: "flex",
          position: "absolute",
          left: SIDE + RULE / 2,
          top: TOP + RULE / 2,
          width,
          height: BOTTOM - TOP - RULE,
          padding: `0 ${PAD}px`,
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        {eyebrow ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginBottom: 24,
            }}
          >
            <div style={{ width: 12, height: 12, backgroundColor: BLUE }} />
            <span style={{ ...caption, fontSize: 20, color: INK2 }}>
              {eyebrow}
            </span>
          </div>
        ) : null}
        <div
          style={{
            fontFamily: DISPLAY,
            fontSize: title.length > 48 ? 54 : 64,
            fontWeight: 500,
            lineHeight: 1.08,
            letterSpacing: title.length > 48 ? -1.4 : -1.8,
            maxWidth: 1000,
          }}
        >
          {truncate(title, 90)}
        </div>
        {description ? (
          <div
            style={{
              marginTop: 20,
              fontSize: 26,
              lineHeight: 1.42,
              color: MUTE,
              maxWidth: 940,
            }}
          >
            {truncate(description, 140)}
          </div>
        ) : null}
      </div>

      <div
        style={{
          display: "flex",
          position: "absolute",
          left: SIDE + RULE / 2,
          top: BOTTOM + RULE / 2,
          width,
          height: ogSize.height - BOTTOM - RULE / 2,
          padding: `0 ${PAD}px`,
          alignItems: "center",
          justifyContent: "space-between",
          ...caption,
        }}
      >
        <div style={{ display: "flex" }}>{footer}</div>
        {footerEnd ? <div style={{ display: "flex" }}>{footerEnd}</div> : null}
      </div>
    </div>
  );
}

interface BrandOgImageProps {
  title: string;
  description?: string;
  /** The eyebrow over the title, e.g. "Docs" */
  label?: string;
  footer?: ReactNode;
  /**
   * A picture at the end of the top row, level with the wordmark (a QR
   * type's mark, about 96 px).
   */
  mark?: ReactNode;
}

export function BrandOgImage({
  title,
  description,
  label,
  footer = "Free · Open source · No signup",
  mark,
}: BrandOgImageProps) {
  return (
    <Frame
      description={description}
      eyebrow={label}
      footer={footer}
      mark={mark}
      title={title}
    />
  );
}

/**
 * A page's own Open Graph image in the brand frame, for `opengraph-image.tsx`
 * files. The page's metadata must pass `ownOgImage: true` to createMetadata,
 * or the site-wide default hides this one.
 */
export async function renderPageOgImage(props: BrandOgImageProps) {
  return new ImageResponse(<BrandOgImage {...props} />, {
    ...ogSize,
    fonts: await loadOgFonts(),
  });
}

/** Site-wide default image, served by app/opengraph-image.tsx and app/twitter-image.tsx */
export async function renderSiteOgImage() {
  return new ImageResponse(
    <BrandOgImage
      title="Free QR codes, plus dynamic codes that keep working"
      description="Logos, gradients and patterns. PNG, SVG, PDF, EPS or TIFF. Editable short links, hosted pages and scan analytics."
    />,
    { ...ogSize, fonts: await loadOgFonts() }
  );
}

interface ArticleOgImageProps {
  /** The eyebrow, e.g. "Customers" */
  section: string;
  title: string;
  /** Bottom left, e.g. the authors */
  byline?: string;
  /** Bottom right, e.g. the category */
  tag?: string;
}

/**
 * One article's card (a customer story): the brand frame with the section as
 * the eyebrow, and the byline and tag in the bottom row. For an app that
 * loads the fonts itself (the private site); others use
 * renderArticleOgImage.
 */
export function ArticleOgImage({
  section,
  title,
  byline,
  tag,
}: ArticleOgImageProps) {
  return (
    <Frame eyebrow={section} footer={byline} footerEnd={tag} title={title} />
  );
}

/** One article's Open Graph image (ArticleOgImage), with the fonts. */
export async function renderArticleOgImage(props: ArticleOgImageProps) {
  return new ImageResponse(<ArticleOgImage {...props} />, {
    ...ogSize,
    fonts: await loadOgFonts(),
  });
}
