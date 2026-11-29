import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { MockupImage } from "@/components/mockups/mockup-image";
import { useCaseImages, type Visual } from "@/components/mockups/visuals";
import { RAIL_INSET } from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import { cellClass } from "@/components/sections/tools/cards";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import type { Messages } from "@/lib/i18n/messages";
import { generatorPath } from "@/lib/landing/generator-paths";
import {
  type ShowcaseStyleName,
  showcaseThemeStyles,
} from "@/lib/landing/showcase-styles";
import { playgroundDesignHref } from "@/lib/playground-style";
import type { ContentType } from "@/types/qr-content";

export interface UseCase {
  /** Its copy: messages (home.useCases.items.<key>). */
  key: keyof Messages["home"]["useCases"]["items"];
  /** Where the card goes. */
  href: string;
  /** The type's generator page, linked from the card's link text beside its own link. */
  about?: string;
  image: Visual;
}

/**
 * The playground on the job's content type, in the look of the code in the
 * card's illustration (scripts/use-case-art/codes.ts names it), with QRdx's
 * generic sample for the type where it has one. The type's generator page
 * stays linked from the card too: the home page's links are how search
 * engines find those pages.
 */
const startWith = (type: ContentType, look: ShowcaseStyleName) => ({
  href: playgroundDesignHref({
    type,
    sample: true,
    design: showcaseThemeStyles(look),
  }),
  about: generatorPath(type),
});

export const useCases: UseCase[] = [
  {
    key: "menus",
    ...startWith("url", "menu"),
    image: useCaseImages.cafeTableTent,
  },
  {
    key: "businessCards",
    ...startWith("vcard", "signature"),
    image: useCaseImages.businessCard,
  },
  {
    key: "wifi",
    ...startWith("wifi", "dots"),
    image: useCaseImages.hotelWifi,
  },
  {
    key: "payments",
    ...startWith("upi", "classy"),
    image: useCaseImages.marketStallUpi,
  },
  {
    key: "packaging",
    href: "/tools/bulk",
    image: useCaseImages.productPackaging,
  },
  {
    key: "events",
    ...startWith("attendance", "ticket"),
    image: useCaseImages.eventCheckIn,
  },
  {
    key: "shelves",
    ...startWith("amazon", "facet"),
    image: useCaseImages.retailShelf,
  },
  {
    key: "posters",
    href: "/tools/print-size",
    image: useCaseImages.busStopPoster,
  },
];

/**
 * Eight jobs as ruled cells rail to rail, four across from lg, each with
 * its drawn scene (a real code in every one) and two separate links: the
 * cell opens the playground, the type's name opens its generator page.
 */
export function UseCasesSection() {
  const t = useTranslations("home.useCases");
  return (
    <section
      id="use-cases"
      aria-labelledby="use-cases-heading"
      className="flex w-full flex-col"
    >
      <SectionHeader eyebrow={t("eyebrow")} align="start">
        <h2 id="use-cases-heading" className={SECTION_TITLE}>
          {t("title")}
        </h2>
        <p className={SECTION_LEDE}>{t("description")}</p>
      </SectionHeader>
      {/* The cells start under the header's rule and end at the section's. */}
      <ul
        className={cn(
          RAIL_INSET,
          "grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4",
        )}
      >
        {useCases.map((useCase) => (
          <li
            key={useCase.href}
            // Two separate links, never one inside the other: the cell's
            // link (stretched over it) opens the playground, and the type
            // name at the bottom opens its generator page.
            className={cn(
              cellClass,
              "group relative flex flex-col transition-colors duration-200 hover:bg-foreground/[0.03] has-[[data-card-link]:focus-visible]:ring-2 has-[[data-card-link]:focus-visible]:ring-ring/40 has-[[data-card-link]:focus-visible]:ring-inset",
            )}
          >
            <Link
              aria-label={t(`items.${useCase.key}.cardLabel`)}
              className="absolute inset-0 z-0 outline-none"
              data-card-link=""
              href={useCase.href}
            />
            <div className="aspect-[4/3] overflow-hidden border-b bg-muted">
              {/* Decorative: the cell's title names the scene. */}
              <MockupImage
                {...useCase.image}
                alt=""
                bare
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                className="h-full object-cover transition-transform duration-500 ease-[cubic-bezier(.32,.72,0,1)] group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-6">
              <h3 className="font-medium tracking-tight text-foreground">
                {t(`items.${useCase.key}.title`)}
              </h3>
              <p className="text-sm text-muted-foreground text-pretty leading-relaxed">
                {t(`items.${useCase.key}.description`)}
              </p>
              <span className="mt-auto flex items-center justify-between gap-2 pt-3 text-sm font-medium text-foreground">
                {useCase.about ? (
                  <Link
                    className="relative z-10 rounded-sm underline decoration-foreground/25 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    href={useCase.about}
                  >
                    {t(`items.${useCase.key}.linkText`)}
                  </Link>
                ) : (
                  t(`items.${useCase.key}.linkText`)
                )}
                <ArrowRight
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground transition-[color,transform] duration-200 ease-[cubic-bezier(.32,.72,0,1)] group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none"
                />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
