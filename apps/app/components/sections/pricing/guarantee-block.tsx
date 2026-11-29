import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowRight,
  CalendarTick,
  Forbidden2,
  type Icon,
  Import,
  Link2,
  ScanBarcode,
  ShieldTick,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { SectionHeader } from "@/components/sections/section-header";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import type { Messages } from "@/lib/i18n/messages";
import { PRODUCT_FACTS } from "@/lib/product-facts";
import en from "@/messages/en.json";

/** "Never-Hostage" is never translated; "Guarantee" is (messages/glossary.json). */
export const GUARANTEE_NAME = "Never-Hostage Guarantee";

type PromiseKey = keyof Messages["pricing"]["guarantee"]["promises"];

export interface GuaranteePromise {
  key: PromiseKey;
  icon: Icon;
  /** English (the guarantee page and /pricing.md); GuaranteeBlock translates. */
  title: string;
  body: string;
}

const promise = (key: PromiseKey, icon: Icon): GuaranteePromise => ({
  key,
  icon,
  ...en.pricing.guarantee.promises[key],
});

/** The guarantee's promises; app/[lang]/(home)/guarantee renders the full page. */
export const GUARANTEE_PROMISES: GuaranteePromise[] = [
  promise("static", ScanBarcode),
  promise("redirecting", Link2),
  promise("noAds", Forbidden2),
  promise("limits", ShieldTick),
  promise("export", Import),
  promise("notice", CalendarTick),
];

/**
 * Short version for the pricing page: the strip and heading, then the six
 * promises as one ruled grid, rail to rail.
 */
export function GuaranteeBlock({ className }: { className?: string }) {
  const t = useTranslations("pricing.guarantee");
  const sections = useTranslations("sections");
  return (
    <section
      aria-labelledby="guarantee"
      className={cn("flex w-full flex-col", className)}
    >
      <SectionHeader
        eyebrow={sections("guarantee")}
        pattern="scan"
        align="start"
        action={
          <Link
            className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
            href="/guarantee"
          >
            {t("link")}
            <ArrowRight
              aria-hidden
              className="size-4 transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        }
      >
        <p className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
          <ShieldTick aria-hidden className="size-4" />
          {t("eyebrow")}
        </p>
        <h2 id="guarantee" className={SECTION_TITLE}>
          {t("title")}
        </h2>
        <p className={SECTION_LEDE}>{t("description")}</p>
      </SectionHeader>
      <ul className="mx-6 grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
        {GUARANTEE_PROMISES.map((promise) => (
          <li className="flex gap-4 bg-background px-4 py-6" key={promise.key}>
            <promise.icon
              aria-hidden
              className="mt-0.5 size-5 shrink-0 text-foreground/80"
            />
            <div className="flex flex-col gap-1.5">
              <h3 className={ITEM_TITLE}>
                {t(`promises.${promise.key}.title`)}
              </h3>
              <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
                {t(`promises.${promise.key}.body`, {
                  freezeFromDate: PRODUCT_FACTS.freezeFromDate,
                })}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
