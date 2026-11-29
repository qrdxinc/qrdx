import { SectionHeader } from "@/components/sections/section-header";
import { SECTION_TITLE } from "@/components/sections/type-scale";

interface CompareGuideProps {
  competitor: string;
  children: React.ReactNode;
}

// Each page's frontmatter keeps `sources` and `lastVerified` as the research
// record; they aren't shown on the page.
export function CompareGuide({ competitor, children }: CompareGuideProps) {
  return (
    <section aria-labelledby="guide" className="flex w-full flex-col">
      <SectionHeader eyebrow="Guide">
        <h2 className={SECTION_TITLE} id="guide">
          QRdx or {competitor}: which should you use?
        </h2>
      </SectionHeader>

      <div className="w-full max-w-3xl p-10">
        <div className="prose prose-neutral max-w-none dark:prose-invert prose-headings:font-medium prose-headings:tracking-tight prose-a:font-medium prose-a:text-foreground prose-a:decoration-foreground/30 prose-a:underline-offset-4 hover:prose-a:decoration-foreground">
          {children}
        </div>
      </div>
    </section>
  );
}
