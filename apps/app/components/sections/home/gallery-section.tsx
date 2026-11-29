import { Button } from "@repo/design-system/components/ui/button";
import { useTranslations } from "next-intl";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { SectionHeader } from "@/components/sections/section-header";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { ShowcaseWall } from "@/components/showcase/showcase-wall";
import { WALL_PATH, WallLink } from "@/components/showcase/wall-heading";
import { HOME_WALL } from "@/lib/landing/showcase-wall";

// Home page "Made with QRdx" wall: a curated selection of real codes, every
// content type in a look from every theme family, fading out into the page
// with "Show more" leading to the full wall on /community. Each tile opens
// the playground with its own look and content type (hosted page tiles open
// their live demo). It opens with the frame's strip like every section.

export function GallerySection() {
  const t = useTranslations("home.gallery");
  return (
    <section
      id="gallery"
      aria-labelledby="gallery-heading"
      className="flex w-full flex-col"
    >
      <SectionHeader
        eyebrow={t("eyebrow")}
        align="start"
        action={<WallLink href={WALL_PATH}>{t("seeAll")}</WallLink>}
      >
        <h2 id="gallery-heading" className={SECTION_TITLE}>
          {t("title")}
        </h2>
        <p className={SECTION_LEDE}>{t("description")}</p>
      </SectionHeader>
      <div className="relative w-full px-10 py-8 md:py-14">
        <ShowcaseWall rows={HOME_WALL} fade />
        <div className="absolute inset-x-0 bottom-14 flex justify-center md:bottom-20">
          <Button
            asChild
            variant="outline"
            className="rounded-full bg-background px-5 shadow-sm dark:bg-background"
          >
            <Link href={WALL_PATH}>{t("showMore")}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
