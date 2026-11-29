import {
  MAX_BULK_TOOL_ROWS,
  MAX_BULK_TOOL_ROWS_SIGNED_OUT,
} from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight2, TickCircle } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { BrowserFrame } from "@/components/mockups/browser-frame";
import { LoopVideo } from "@/components/mockups/loop-video";
import { loopVideos } from "@/components/mockups/visuals";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import { BulkGenerator } from "@/components/sections/tools/bulk-generator";
import { FaqList } from "@/components/sections/tools/faq-list";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import { ITEM_TITLE, SECTION_TITLE } from "@/components/sections/type-scale";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { PLAN_LIMITS } from "@/lib/plans";

const rows = MAX_BULK_TOOL_ROWS;
/** Rows a file can have with no account (more asks for a free one). */
const limit = MAX_BULK_TOOL_ROWS_SIGNED_OUT;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "tools.bulk" });
  return localizedMetadata({
    locale,
    path: "/tools/bulk",
    title: t("metaTitle"),
    description: t("metaDescription", { rows, limit }),
    ownOgImage: true,
  });
}

const STEPS = ["prepare", "map", "style", "download"] as const;
const FAQS = [
  "upload",
  "howMany",
  "row",
  "excel",
  "static",
  "names",
  "code",
] as const;

export default async function BulkPage() {
  const locale = await requireLocale();
  const [t, common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "tools.bulk" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);
  const faqs = FAQS.map((key) => ({
    question: t(`faq.${key}Question`),
    answer:
      key === "howMany"
        ? t("faq.howManyAnswer", { rows, limit })
        : t(`faq.${key}Answer`),
  }));
  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <ToolHero
        pattern="rain"
        crumbs={[
          { name: common("home"), path: "/" },
          { name: common("tools"), path: "/tools" },
          { name: t("crumb"), path: "/tools/bulk" },
        ]}
        title={t("title")}
        intro={[t("intro1"), t("intro2", { rows, limit })]}
      >
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <ul className="contents">
            {[
              t("facts.rows", { rows }),
              t("facts.styled"),
              t("facts.svg"),
              t("facts.browser"),
            ].map((fact) => (
              <li key={fact} className="inline-flex items-center gap-1.5">
                <TickCircle aria-hidden className="size-3.5" />
                {fact}
              </li>
            ))}
          </ul>
          {(
            [
              ["/docs/developers/cli#many-codes-from-a-csv", t("cliLink")],
              ["/qr-code-api", t("apiLink")],
            ] as const
          ).map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="inline-flex items-center gap-1 font-medium text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              {label}
              <ArrowRight2 aria-hidden className="size-3.5" />
            </Link>
          ))}
        </div>
      </ToolHero>

      <section aria-label={t("toolLabel")} className="flex w-full flex-col">
        <SectionStrip label={sections("tool")} />
        <div className="px-10 py-10">
          <ClientMessages
            namespaces={[
              "tools.bulk.generator",
              "editor.connections",
              // The line after a run (components/sign-up-nudge.tsx).
              "auth.nudge",
            ]}
          >
            <BulkGenerator freeDynamicCodes={PLAN_LIMITS.free.dynamicCodes} />
          </ClientMessages>
        </div>
      </section>

      <section aria-labelledby="how" className="flex w-full flex-col">
        <SectionHeader eyebrow={sections("howItWorks")} pattern="topo">
          <h2 id="how" className={cn(SECTION_TITLE, "text-center")}>
            {t("howTitle")}
          </h2>
        </SectionHeader>
        {/* The four steps as one ruled row, rail to rail. */}
        <ol className="mx-6 grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li
              key={step}
              className="flex flex-col gap-2 bg-background px-4 py-6"
            >
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className={ITEM_TITLE}>{t(`steps.${step}.title`)}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed text-pretty">
                {t(`steps.${step}.body`)}
              </p>
            </li>
          ))}
        </ol>
        <div className="border-t px-10 py-12 md:py-16">
          <BrowserFrame
            url="qrdx.dev/tools/bulk"
            className="mx-auto w-full max-w-4xl"
          >
            <LoopVideo {...loopVideos.bulk} />
          </BrowserFrame>
        </div>
      </section>

      <FaqList title={t("faqTitle")} faqs={faqs} />
    </main>
  );
}
