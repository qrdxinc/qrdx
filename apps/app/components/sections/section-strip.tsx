import { cn } from "@repo/design-system/lib/utils";
import styles from "./section-strip.module.css";

const CELLS = 14;

/**
 * The strip's module row: the label's own bits (a fixed pattern without
 * one), so each section carries a different run of dark and light modules.
 */
function modules(label: string | undefined) {
  const text = label || "qrdx";
  return Array.from({ length: CELLS }, (_, i) => {
    const code = text.charCodeAt(i % text.length);
    return { at: i, dark: ((code >> (i % 7)) & 1) === 1 };
  });
}

interface SectionStripProps {
  /** The section's short name, e.g. "Use cases". */
  label?: string;
  className?: string;
}

/**
 * The ruled strip every marketing section opens with: the section's number
 * in page order, its name, and a short row of QR modules, with a finder eye
 * where its rule crosses each of the page's two rails
 * (components/sections/marketing-shell.tsx).
 */
export function SectionStrip({ label, className }: SectionStripProps) {
  return (
    <div
      className={cn(
        styles.strip,
        "relative flex h-11 w-full items-center gap-3 border-b px-10 font-mono text-[11px] tracking-wider text-muted-foreground uppercase",
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute top-1/2 left-6 h-3.5 w-0.5 -translate-y-1/2 bg-primary"
      />
      <span aria-hidden className="flex items-center gap-1.5">
        <span className="text-muted-foreground/50">[</span>
        <span className={cn(styles.index, "text-primary")} />
        <span className="text-muted-foreground/50">]</span>
      </span>
      {label ? (
        <>
          <span aria-hidden className="text-muted-foreground/40">
            ·
          </span>
          <span>{label}</span>
        </>
      ) : null}
      <span aria-hidden className="ml-auto flex items-center gap-[3px]">
        {modules(label).map((cell) => (
          <span
            key={cell.at}
            className={cn(
              "size-1 rounded-[1px]",
              cell.dark ? "bg-foreground/45" : "bg-foreground/10",
            )}
          />
        ))}
      </span>
      <span aria-hidden className={cn(styles.eye, "left-[20px]")} />
      <span aria-hidden className={cn(styles.eye, "right-[20px]")} />
    </div>
  );
}
