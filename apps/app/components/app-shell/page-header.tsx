import type { ReactNode } from "react";

/**
 * Title row for app shell pages (styles/clean-app.css .qa-head): the title
 * in Funnel Display, one muted line under it, the actions at the end.
 */
export function PageHeader({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="qa-head">
      <div className="min-w-0">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="qa-acts">{children}</div>}
    </div>
  );
}
