import { Info, Tick } from "@repo/design-system/components/icons";
import { Badge } from "@repo/design-system/components/ui/badge";
import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { COPY } from "@/app/(app)/(home)/community/[type]/copy";
import { getAdminUser } from "@/app/(app)/admin/_lib/guard";
import { GALLERY_GRID } from "@/components/community/browse-sidebar";
import { STAGE } from "@/components/community/card-layout";
import { CreatorLine } from "@/components/community/creator-line";
import { ItemActions } from "@/components/community/item-actions";
import { ItemGrid, ItemRow } from "@/components/community/item-card";
import {
  designSentence,
  FrameContents,
  sampleFrames,
  ThemeContents,
  withoutFrame,
} from "@/components/community/item-details";
import { FrameInUse, ThemeInUse } from "@/components/community/item-previews";
import { RemoveItemButton } from "@/components/community/remove-item-button";
import { RowSection } from "@/components/community/row-section";
import { ScenePicture } from "@/components/community/scene-picture";
import { LightPhone } from "@/components/community/stage-mockups";
import { TryIt } from "@/components/community/try-it";
import { frameParts } from "@/lib/community/design-parts";
import { itemScanGate } from "@/lib/community/home";
import {
  COMMUNITY_LICENSE_NAME,
  COMMUNITY_LICENSE_URL,
} from "@/lib/community/licence";
import { workspaceCanUnpublish } from "@/lib/community/publish-access";
import { getItem, moreFromCreator, remixesOf } from "@/lib/community/queries";
import { MIN_GATE_SCORE } from "@/lib/community/scan-samples";
import { sceneFacts } from "@/lib/community/scene-official";
import { isIndexedItemType } from "@/lib/community/sitemap";
import {
  type CommunityItemDetail,
  itemPath,
  TYPE_LABELS,
  TYPE_SEGMENTS,
  typeFromSegment,
} from "@/lib/community/types";
import { viewerId } from "@/lib/community/viewer";
import { templateExample } from "@/lib/landing/preview-fill";
import { getTemplate } from "@/lib/landing/templates";
import { createMetadata } from "@/lib/metadata";
import { contentTypeLabel } from "@/lib/qr-design/content";
import type { ContentType } from "@/types/qr-content";

const loadItem = cache(async (segment: string, slug: string) => {
  const type = typeFromSegment(segment);
  if (!type) return null;
  return getItem(type, slug, await viewerId());
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ type: string; slug: string }>;
}): Promise<Metadata> {
  const { type, slug } = await params;
  const item = await loadItem(type, slug);
  if (!item) return {};
  const by = item.creator.handle
    ? `@${item.creator.handle}`
    : item.creator.displayName;
  return createMetadata({
    title: `${item.name}: free QR code ${TYPE_LABELS[item.type].one.toLowerCase()} by ${by}`,
    description:
      item.description ??
      `A free QR code ${TYPE_LABELS[item.type].one.toLowerCase()} from the QRdx community, under ${COMMUNITY_LICENSE_NAME}.`,
    path: `/community/${type}/${slug}`,
    // Frames' pages are kept out of search until they carry more text of
    // their own; their links are still followed (lib/community/sitemap.ts).
    ...(isIndexedItemType(item.type)
      ? {}
      : { robots: { index: false, follow: true } }),
  });
}

export default async function CommunityItemPage({
  params,
}: {
  params: Promise<{ type: string; slug: string }>;
}) {
  const { type: segment, slug } = await params;
  const item = await loadItem(segment, slug);
  if (!item) notFound();
  const viewer = await viewerId();
  const [more, admin, remixes, managesSource] = await Promise.all([
    moreFromCreator(item),
    getAdminUser(),
    item.id && item.remixCount ? remixesOf(item.id) : [],
    // An owner or admin of the workspace it was published from may
    // unpublish it too.
    viewer && item.id && !item.isMine
      ? workspaceCanUnpublish(viewer, item.id)
      : false,
  ]);
  const typeLabel = TYPE_LABELS[item.type];
  const isDesign = item.type === "frame" || item.type === "theme";
  const frame =
    item.type === "frame" && item.preview.frame
      ? frameParts(item.preview.frame)
      : null;
  // The page stays on the server: the actions only need the item's id.
  const { page, ...actionItem } = item;
  const scene = item.type === "scene" ? item.scene : undefined;
  const facts = scene ? sceneFacts(scene) : null;

  return (
    <main className="w-full">
      <div className="hc-row">
        <div className="hc-in">
          <nav
            aria-label="Breadcrumb"
            className="qx-cm-crumbs flex min-w-0 items-center gap-1.5"
          >
            <Link className="hover:text-foreground" href="/community">
              Community
            </Link>
            <span aria-hidden>/</span>
            <Link
              className="hover:text-foreground"
              href={`/community/${TYPE_SEGMENTS[item.type]}`}
            >
              {/* The gallery's own heading: "QR Sekai" for scenes, as its tab */}
              {COPY[item.type].heading}
            </Link>
            <span aria-hidden>/</span>
            <span className="text-foreground truncate">{item.name}</span>
          </nav>

          <div className="qx-cm-item">
            <div className="qx-cm-item-stage min-w-0">
              {item.type === "collection" ? (
                <ItemGrid
                  cards={item.entries ?? []}
                  className={GALLERY_GRID}
                  eager={4}
                />
              ) : item.unavailable ? (
                <div className="text-muted-foreground flex aspect-[4/3] items-center justify-center border border-dashed p-8 text-center text-sm text-pretty">
                  This kit is no longer available: its page template was removed
                  from the community.
                </div>
              ) : item.type === "kit" ? (
                // The look with your link, and the page on its phone beside
                // it, rising from the stage's edge.
                <TryIt
                  page={
                    page && (
                      <LightPhone
                        className="absolute top-[9%] left-[54%] w-[38%]"
                        content={page.content}
                        example={templateExample(item)}
                        still
                      />
                    )
                  }
                  style={item.preview}
                />
              ) : scene ? (
                // The scene at an angle on its backdrop
                <div
                  className={cn(
                    "relative mx-auto aspect-square w-full max-w-[560px] overflow-hidden",
                    STAGE,
                  )}
                  data-stage=""
                >
                  <ScenePicture large scene={scene} />
                </div>
              ) : page ? (
                // The whole page on a light phone, standing on the stage.
                <div
                  className={cn(
                    "relative mx-auto aspect-[4/5] w-full max-w-[560px] overflow-hidden",
                    STAGE,
                  )}
                  data-stage=""
                >
                  <LightPhone
                    className="absolute top-[6%] left-1/2 h-[88%] -translate-x-1/2"
                    content={page.content}
                    example={templateExample(item)}
                    still
                  />
                </div>
              ) : (
                <TryIt style={item.preview} />
              )}
            </div>

            <div className="qx-cm-item-info min-w-0 space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h1>{item.name}</h1>
                  {item.isOfficial && <Badge variant="outline">Official</Badge>}
                  {scene?.kind === "generated" && (
                    <Badge variant="outline">Made with AI</Badge>
                  )}
                </div>
                {isDesign && (
                  <p className="text-sm leading-relaxed text-pretty">
                    {designSentence(item)}
                  </p>
                )}
                <p className="text-muted-foreground text-sm">
                  {typeLabel.one}
                  {item.type === "collection" && item.entries
                    ? ` · ${item.entries.length} items`
                    : ` · v${item.version}`}{" "}
                  ·{" "}
                  <a
                    className="underline underline-offset-2"
                    href={COMMUNITY_LICENSE_URL}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {COMMUNITY_LICENSE_NAME}
                  </a>
                </p>
                <CreatorLine creator={item.creator} size="md" />
                {item.description && (
                  <p className="text-sm leading-relaxed text-pretty">
                    {item.description}
                  </p>
                )}
                {item.remixedFromLabel && (
                  <p className="text-muted-foreground text-xs">
                    Remix of{" "}
                    {item.remixedFrom ? (
                      <Link
                        className="text-foreground underline underline-offset-2"
                        href={itemPath(
                          item.remixedFrom.type,
                          item.remixedFrom.slug,
                        )}
                      >
                        {item.remixedFromLabel}
                      </Link>
                    ) : (
                      item.remixedFromLabel
                    )}
                  </p>
                )}
              </div>

              {isDesign && <ScanCheck item={item} />}

              <ItemActions
                item={{ ...actionItem, isMine: item.isMine || managesSource }}
              />

              {admin && item.id && (
                <RemoveItemButton itemId={item.id} name={item.name} />
              )}

              {item.type === "theme" && <ThemeContents style={item.preview} />}
              {frame && <FrameContents parts={frame} />}

              <dl className="qx-cm-facts">
                {facts && (
                  <>
                    <dt className="text-muted-foreground">Scene</dt>
                    <dd>
                      {facts.scene ??
                        "Generated on QR Sekai from a description"}
                    </dd>
                    <dt className="text-muted-foreground">Colours</dt>
                    <dd>{facts.colour}</dd>
                    <dt className="text-muted-foreground">Light</dt>
                    <dd>{facts.light}</dd>
                    <dt className="text-muted-foreground">Backdrop</dt>
                    <dd>{facts.backdrop}</dd>
                    <dt className="text-muted-foreground">Exports</dt>
                    <dd>PNG facing you or at an angle · video · embed</dd>
                  </>
                )}
                {page && item.type === "page-template" && (
                  <>
                    <dt className="text-muted-foreground">Page type</dt>
                    <dd>{getTemplate(page.type)?.label ?? page.type}</dd>
                    <dt className="text-muted-foreground">Details</dt>
                    <dd className="text-pretty">
                      Links, contact details and photos were taken out when it
                      was shared. Put in your own after you use it.
                    </dd>
                  </>
                )}
                {item.contentTypes.length > 0 && (
                  <>
                    <dt className="text-muted-foreground">Works with</dt>
                    <dd>
                      {item.contentTypes
                        .map((type) => contentTypeLabel(type as ContentType))
                        .join(" · ")}
                    </dd>
                  </>
                )}
                {isDesign && (
                  <>
                    <dt className="text-muted-foreground">Exports</dt>
                    <dd>PNG · SVG · PDF · EPS</dd>
                  </>
                )}
                {item.tags.length > 0 && (
                  <>
                    <dt className="text-muted-foreground">Tags</dt>
                    <dd>{item.tags.join(" · ")}</dd>
                  </>
                )}
                {(item.likeCount > 0 ||
                  item.saveCount > 0 ||
                  item.useCount > 0) && (
                  <>
                    <dt className="text-muted-foreground">Activity</dt>
                    <dd className="tabular-nums">
                      {item.useCount} {item.useCount === 1 ? "use" : "uses"} ·{" "}
                      {item.likeCount} {item.likeCount === 1 ? "like" : "likes"}{" "}
                      · {item.saveCount}{" "}
                      {item.saveCount === 1 ? "bookmark" : "bookmarks"}
                    </dd>
                  </>
                )}
              </dl>
            </div>
          </div>
        </div>
      </div>

      {item.type === "frame" && (
        <RowSection
          sub="With a sample code, on the things people print it on."
          title="How it looks"
        >
          <FrameInUse style={item.preview} />
        </RowSection>
      )}
      {item.type === "theme" && (
        <RowSection
          sub="With a sample code, on the things people print it on."
          title="How it looks"
        >
          <ThemeInUse
            frames={sampleFrames(item.preview)}
            look={withoutFrame(item.preview)}
          />
        </RowSection>
      )}
      <ItemRow cards={remixes} title="Remixes" />
      <ItemRow
        cards={more}
        href={
          item.creator.handle ? `/community/@${item.creator.handle}` : undefined
        }
        title={`More from ${item.creator.displayName}`}
      />
      {item.type === "kit" && (
        <ItemRow cards={item.entries ?? []} title="In this kit" />
      )}
      {page && (
        <section className="hc-row">
          <div className="hc-in qx-cm-howto">
            <h2>How to use it</h2>
            <ol className="mt-2 list-decimal space-y-1 ps-5">
              <li>Select Use {item.type === "kit" ? "kit" : "template"}.</li>
              <li>
                {item.type === "kit"
                  ? "The page is copied into your workspace as a draft, and the look as a saved theme. Put in your own links, details and photos."
                  : "It's copied into your workspace as a draft page. Put in your own links, details and photos."}
              </li>
              <li>Create its QR code to put the page live.</li>
            </ol>
            <p className="mt-3 text-xs">
              Free under {COMMUNITY_LICENSE_NAME}: use it for anything, no
              credit needed.
            </p>
          </div>
        </section>
      )}
      {scene && (
        <section className="hc-row">
          <div className="hc-in qx-cm-howto">
            <h2>How to use it</h2>
            <ol className="mt-2 list-decimal space-y-1 ps-5">
              <li>Select Use this scene. It opens on QR Sekai.</li>
              <li>Type your link. The scene turns into its QR code.</li>
              <li>
                Download it facing you, at an angle or as a video, or embed it.
                Remix changes its look, and you can publish yours.
              </li>
            </ol>
            <p className="mt-3 text-xs">
              Free under {COMMUNITY_LICENSE_NAME}: use it for anything, no
              credit needed.
            </p>
          </div>
        </section>
      )}
      {isDesign && (
        <section className="hc-row">
          <div className="hc-in qx-cm-howto">
            <h2>How to use it</h2>
            <ol className="mt-2 list-decimal space-y-1 ps-5">
              <li>Select Use in editor.</li>
              <li>
                Enter your content
                {item.type === "frame" ? " and edit the labels" : ""}.
              </li>
              <li>Download, or save it as a dynamic code.</li>
            </ol>
            <p className="mt-3 text-xs">
              Free under {COMMUNITY_LICENSE_NAME}: use it for anything, no
              credit needed.
            </p>
          </div>
        </section>
      )}
    </main>
  );
}

async function ScanCheck({ item }: { item: CommunityItemDetail }) {
  const gate = await itemScanGate(JSON.stringify(item.preview));
  const subject =
    item.type === "frame" ? "On a plain code, it scans" : "It scans";
  return (
    <div className="qx-cm-scan space-y-1.5 text-sm">
      <p className="font-medium">Scan check</p>
      <ul className="space-y-1">
        {gate.results.map((result) => (
          <li className="flex items-center gap-2" key={result.sample}>
            {result.passed ? (
              <Tick aria-hidden className="size-4 shrink-0" />
            ) : (
              <Info
                aria-hidden
                className="text-muted-foreground size-4 shrink-0"
              />
            )}
            <span>
              {subject} {result.passed ? "Great" : "below Great"} with{" "}
              {result.label}{" "}
              <span className="text-muted-foreground tabular-nums">
                ({result.grade === "too-long" ? "too long" : result.score})
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-xs">
        Scored on the server the way the editor scores a design (Great is{" "}
        {MIN_GATE_SCORE} or more).
      </p>
    </div>
  );
}
