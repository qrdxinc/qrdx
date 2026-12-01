import { type ReactNode, ViewTransition } from "react";

// The "Made with QRdx" heading of the community wall
// (/community/made-with-qrdx, which the marketing site's home wall links
// to). It sits in a <ViewTransition> with one name, so a navigation between
// two pages that show the heading carries it across while the page
// cross-fades (React's View Transitions, which Next.js runs on every
// navigation; browsers without the API just navigate). It never animates on
// other navigations, and not at all with reduced motion.

/** Hoisted once into <head> by React (same href). */
const TRANSITION_CSS = `::view-transition-group(.made-with-qrdx){animation-duration:420ms;animation-timing-function:cubic-bezier(.32,.72,0,1)}@media (prefers-reduced-motion:reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}`;

export function WallHeading({
  id,
  title,
  description,
  action,
  as: Heading = "h2",
}: {
  /** id of the heading element (for aria-labelledby). */
  id: string;
  title: string;
  description: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <>
      <style href="made-with-qrdx-transition" precedence="default">
        {TRANSITION_CSS}
      </style>
      <ViewTransition
        name="made-with-qrdx-heading"
        share="made-with-qrdx"
        default="none"
      >
        <div className="flex items-end justify-between gap-6">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Heading
              id={id}
              className="text-2xl font-medium tracking-tighter text-balance md:text-3xl"
            >
              {title}
            </Heading>
            <p className="text-muted-foreground max-w-xl text-sm text-pretty md:text-base">
              {description}
            </p>
          </div>
          {action}
        </div>
      </ViewTransition>
    </>
  );
}
