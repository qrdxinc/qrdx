import { cn } from "@repo/design-system/lib/utils";
import type { ComponentProps, ReactNode } from "react";

/**
 * `info` (a note), `tip` (neutral), `warn`, `error`, `success` and `plan`
 * (a paid plan or a role is needed; see <PlanNote />). `warning` and
 * `idea` are fumadocs' names for `warn` and `tip`.
 */
export type CalloutType =
  | "info"
  | "tip"
  | "idea"
  | "warn"
  | "warning"
  | "error"
  | "success"
  | "plan";

type Variant = "info" | "tip" | "warn" | "error" | "success" | "plan";

const VARIANT: Record<CalloutType, Variant> = {
  info: "info",
  tip: "tip",
  idea: "tip",
  warn: "warn",
  warning: "warn",
  error: "error",
  success: "success",
  plan: "plan",
};

/** A callout whose title starts with "Plan" is a plan requirement. */
function resolveVariant(
  type: CalloutType | undefined,
  title: unknown,
): Variant {
  if (type && type in VARIANT) return VARIANT[type];
  if (typeof title === "string" && /^plans?\b/i.test(title)) return "plan";
  return "info";
}

export interface CalloutProps extends Omit<ComponentProps<"div">, "title"> {
  type?: CalloutType;
  title?: ReactNode;
  /** Replaces the variant's mark. */
  icon?: ReactNode;
}

/**
 * A quiet note in the flow of a page, in the clean look: a hairline box on
 * the quiet grey and a small square mark before its words (blue for a note
 * or a plan, ink for a tip or a success, the status colour only on a
 * warning or an error; styles/clean-docs.css .dx-callout). Content writes
 * `<Callout type="info" title="...">`; Markdown blockquotes render through
 * it too (app/docs/[[...slug]]/page.tsx).
 */
export function Callout({
  type,
  title,
  icon,
  className,
  children,
  ...props
}: CalloutProps) {
  const variant = resolveVariant(type, title);
  return (
    <div
      data-callout={variant}
      role="note"
      {...props}
      className={cn("dx-callout", className)}
    >
      {icon ? (
        <span aria-hidden className="mt-0.5 shrink-0 [&_svg]:size-4">
          {icon}
        </span>
      ) : (
        <span aria-hidden className="dx-callout-mark" />
      )}
      <div className="min-w-0 flex-1">
        {title ? <p className="dx-callout-title">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}
