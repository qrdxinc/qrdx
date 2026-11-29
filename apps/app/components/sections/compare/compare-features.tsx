import { Tick } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { CELL_PAD } from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import { ruledGridClass } from "@/components/sections/tools/cards";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";

export interface FeatureHighlight {
  title: string;
  description: string;
}

interface CompareFeaturesProps {
  competitor: string;
  highlights: FeatureHighlight[];
}

/** Where QRdx is the stronger pick: a ruled grid of the highlights, rail to rail. */
export function CompareFeatures({
  competitor,
  highlights,
}: CompareFeaturesProps) {
  return (
    <section aria-labelledby="why-qrdx" className="flex w-full flex-col">
      <SectionHeader eyebrow="Why QRdx">
        <h2 className={SECTION_TITLE} id="why-qrdx">
          Why choose QRdx over {competitor}?
        </h2>
        <p className={SECTION_LEDE}>
          The areas where QRdx is the stronger pick. The guide below also covers
          where {competitor} is the better choice.
        </p>
      </SectionHeader>

      <ul className={cn("mx-6", ruledGridClass(highlights.length, 2))}>
        {highlights.map((highlight) => (
          <li
            className={cn("flex items-start gap-4 bg-background", CELL_PAD)}
            key={highlight.title}
          >
            <Tick
              aria-hidden
              className="mt-0.5 size-5 shrink-0 text-foreground/80"
              strokeWidth={2}
            />
            <div className="flex flex-col gap-1.5">
              <h3 className={ITEM_TITLE}>{highlight.title}</h3>
              <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
                {highlight.description}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
