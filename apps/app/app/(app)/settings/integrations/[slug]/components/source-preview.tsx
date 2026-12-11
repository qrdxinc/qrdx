"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import type { SourceItem } from "@repo/integrations";
import { ExportSquare, ImportCurve } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/clean/skeleton";
import { useWorkspaceHref } from "@/components/workspace-provider";
import {
  DataConnectionError,
  isIntegrationsMock,
  loadSourcePage,
} from "@/lib/data-connections/client";

/** Where the picker is, by slug (sourcePreview messages); the editor's URL type otherwise. */
const WHERE: Record<string, "whereCalcom"> = {
  calcom: "whereCalcom",
};

/** The sources whose items come with a thumbnail. */
const WITH_IMAGES = new Set(["shopify", "spotify", "youtube"]);

/** A clear pixel: the sample's thumbnails take their size without a request. */
const NO_IMAGE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** The first items, and whether the picker has more. */
interface Preview {
  items: SourceItem[];
  more: boolean;
}

/**
 * What the skeleton is measured from while the items load (never shown):
 * six products, videos or playlists with their thumbnails and more in the
 * picker, or four event types or prices without; each a name over a price
 * or length and its link.
 */
function samplePreview(slug: string): Preview {
  const images = WITH_IMAGES.has(slug);
  return {
    items: Array.from({ length: images ? 6 : 4 }, (_, n) => ({
      id: `sample-${n}`,
      title: "Seasonal house blend, 250 g",
      subtitle: "$14.00",
      url: "https://example.com/products/house-blend",
      image: images ? NO_IMAGE : undefined,
    })),
    more: images,
  };
}

/** What the picker will offer, plus Shopify's bulk CSV. */
export function SourcePreview({ slug, name }: { slug: string; name: string }) {
  const t = useTranslations("app.settings.integrations.sourcePreview");
  const tSettings = useTranslations("app.settings");
  const inWorkspace = useWorkspaceHref();
  const [preview, setPreview] = useState<Preview | null>(null);
  /** Why the items didn't load; "" when the error had no words of its own */
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadSourcePage(slug, {})
      .then((page) => {
        if (cancelled) return;
        setPreview({
          items: page.items.slice(0, 6),
          more: page.items.length > 6 || Boolean(page.nextCursor),
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof DataConnectionError ? err.message : "");
        setPreview({ items: [], more: false });
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <div className="space-y-4 qs-box">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">{t("readyToPick")}</h2>
          <p className="text-muted-foreground text-sm text-pretty">
            {t.rich("chooseFromYourAccountName", {
              name,
              value: t(WHERE[slug] ?? "whereEditor"),
              span: (chunks) => (
                <span className="text-foreground">{chunks}</span>
              ),
            })}
          </p>
        </div>
        {slug === "shopify" && (
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <a
                download
                href={
                  isIntegrationsMock()
                    ? "#"
                    : "/api/integrations/sources/shopify/export"
                }
              >
                <ImportCurve aria-hidden className="size-4" />
                {t("downloadProductsCsv")}
              </a>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href={inWorkspace("/codes/import")}>{t("bulkImport")}</Link>
            </Button>
          </div>
        )}
      </div>

      <Skeleton
        data={preview}
        label={tSettings("loading")}
        sample={samplePreview(slug)}
      >
        {({ items, more }) =>
          error !== null ? (
            <p className="rounded-md bg-muted p-3 text-muted-foreground text-sm text-pretty">
              {error || t("couldntLoad")}
            </p>
          ) : items.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {t("nothingToPickYet")}
            </p>
          ) : (
            // Spaced as the panel spaces its parts: the skeleton holds them
            // a few boxes down, out of reach of the panel's own class.
            <div className="space-y-4">
              <ul className="divide-y rounded-lg border">
                {items.map((item) => (
                  <li
                    className="flex items-center gap-3 px-4 py-2.5"
                    key={item.id}
                  >
                    {item.image && (
                      <img
                        alt=""
                        className="size-9 shrink-0 rounded-md bg-muted object-cover"
                        src={item.image}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{item.title}</p>
                      <p className="truncate text-muted-foreground text-xs">
                        {[item.subtitle, item.url.replace(/^https?:\/\//, "")]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    {item.badge && (
                      <Badge className="shrink-0 font-normal" variant="outline">
                        {item.badge}
                      </Badge>
                    )}
                    <a
                      aria-label={t("openTitle", { title: item.title })}
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                      href={item.url}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <ExportSquare aria-hidden className="size-4" />
                    </a>
                  </li>
                ))}
              </ul>
              {more && (
                <p className="text-muted-foreground text-xs">
                  {t("andMoreInThePicker")}
                </p>
              )}
            </div>
          )
        }
      </Skeleton>
      {slug === "shopify" && (
        <p className="text-muted-foreground text-xs text-pretty">
          {t("theCsvHasOneRow")}
        </p>
      )}
    </div>
  );
}
