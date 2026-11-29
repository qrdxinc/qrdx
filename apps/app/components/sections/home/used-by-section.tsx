import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { CELL_PAD, RAIL_INSET } from "@/components/sections/frame";
import { QuietBand } from "@/components/sections/section-strip";
import { cellClass } from "@/components/sections/tools/cards";
import { FRAME_LABEL } from "@/components/sections/type-scale";
import {
  type Customer,
  customerStoryHref,
  getPublishedCustomers,
} from "@/lib/customers";

// The proof row right after the hero: the guarantee in one line, then
// "Used by" with the companies in lib/customers.ts whose story is
// published, each as its own logo and one line linking to the story. Both
// are true today; with no customer published the row is the guarantee
// alone, never an empty cell. It opens with the frame's quiet band, like
// every section, but has no strip: it belongs to the hero above it. Its
// cells end on the rule the next section opens with.

const LINK =
  "group/link inline-flex items-center gap-1.5 rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function CustomerStoryLink({ customer }: { customer: Customer }) {
  const t = useTranslations("home.customers");
  const Logo = customer.logo;
  return (
    <Link
      href={customerStoryHref(customer)}
      className="group flex flex-col items-start gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:flex-row sm:items-center sm:gap-5"
    >
      <Logo
        title={customer.name}
        className="h-7 w-auto shrink-0 text-foreground/80 transition-colors group-hover:text-foreground motion-reduce:transition-none md:h-8"
      />
      <span aria-hidden="true" className="hidden h-6 w-px bg-border sm:block" />
      <span className="text-sm text-muted-foreground text-pretty">
        {t(`lines.${customer.id}`)}{" "}
        <span className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors group-hover:decoration-foreground motion-reduce:transition-none">
          {t("readStory")}
        </span>
      </span>
    </Link>
  );
}

export function UsedBySection({
  customers = getPublishedCustomers(),
}: {
  customers?: Customer[];
}) {
  const t = useTranslations("home.customers");
  const p = useTranslations("home.proof");
  const withCustomers = customers.length > 0;
  return (
    <section
      id="proof"
      aria-labelledby="proof-heading"
      className="flex w-full flex-col"
    >
      <QuietBand />
      {/* The band's closing rule runs the shell's width, as every rule does. */}
      <div className="border-t">
        <div
          className={cn(
            RAIL_INSET,
            "grid gap-px bg-border",
            withCustomers && "md:grid-cols-2",
          )}
        >
          <div
            className={cn(
              cellClass,
              CELL_PAD,
              "flex flex-col justify-center gap-3",
            )}
          >
            <h2
              id="proof-heading"
              className={cn(FRAME_LABEL, "text-muted-foreground")}
            >
              {p("guaranteeLabel")}
            </h2>
            <p className="max-w-[52ch] text-sm text-muted-foreground text-pretty leading-relaxed">
              {p("guarantee")}
            </p>
            <Link href="/guarantee" className={cn(LINK, "w-fit text-sm")}>
              {p("guaranteeLink")}
              <ArrowRight
                aria-hidden="true"
                className="size-3.5 transition-transform duration-200 group-hover/link:translate-x-0.5 motion-reduce:transition-none"
              />
            </Link>
          </div>
          {withCustomers ? (
            <div
              className={cn(
                cellClass,
                CELL_PAD,
                "flex flex-col justify-center gap-3",
              )}
            >
              <h3 className={cn(FRAME_LABEL, "text-muted-foreground")}>
                {t("eyebrow")}
              </h3>
              <ul className="flex flex-col gap-3">
                {customers.map((customer) => (
                  <li key={customer.id}>
                    <CustomerStoryLink customer={customer} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
