"use client";

import { cn } from "@repo/design-system/lib/utils";
import { ArrowLeft2, ArrowRight2 } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { RAIL } from "./card-layout";

// A row of cards that scrolls sideways: swipe on touch (it snaps card by
// card), scroll or use the arrow buttons on wider screens. The cards come
// from the server as the list's items (<li>); the arrows show, and the row
// fades at its edge (styles/clean-community.css), only when there's more to
// that side.

export function CardRail({
  label,
  children,
  className,
}: {
  /** Names the list for screen readers (the row's title) */
  label: string;
  /** The row's <li> items */
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations("community.cardRail");
  const ref = useRef<HTMLOListElement>(null);
  const [more, setMore] = useState({ before: false, after: false });

  const measure = useCallback(() => {
    const rail = ref.current;
    if (!rail) return;
    // Right to left, scrollLeft runs from 0 down to negative numbers.
    const scrolled = Math.abs(rail.scrollLeft);
    const before = scrolled > 4;
    const after = scrolled + rail.clientWidth < rail.scrollWidth - 4;
    setMore((current) =>
      current.before === before && current.after === after
        ? current
        : { before, after },
    );
  }, []);

  useEffect(() => {
    const rail = ref.current;
    if (!rail) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [measure]);

  const page = (direction: 1 | -1) => {
    const rail = ref.current;
    if (!rail) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const forward = getComputedStyle(rail).direction === "rtl" ? -1 : 1;
    rail.scrollBy({
      left: direction * forward * rail.clientWidth * 0.8,
      behavior: still ? "auto" : "smooth",
    });
  };

  return (
    <div className="group/rail relative">
      <ol
        aria-label={label}
        className={cn(RAIL, className)}
        data-more-after={more.after}
        data-more-before={more.before}
        onScroll={measure}
        ref={ref}
      >
        {children}
      </ol>
      <RailButton
        label={t("previous")}
        onClick={() => page(-1)}
        shown={more.before}
        side="start"
      />
      <RailButton
        label={t("next")}
        onClick={() => page(1)}
        shown={more.after}
        side="end"
      />
    </div>
  );
}

function RailButton({
  side,
  shown,
  label,
  onClick,
}: {
  side: "start" | "end";
  shown: boolean;
  label: string;
  onClick: () => void;
}) {
  const Icon = side === "start" ? ArrowLeft2 : ArrowRight2;
  return (
    <button
      aria-hidden={!shown}
      aria-label={label}
      className={cn(
        // Centred on the designs' boxes (the row's top 80%), inside the edge.
        "qx-cm-arrow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hc-blue)] absolute top-[38%] z-20 hidden -translate-y-1/2 place-items-center md:grid",
        side === "start" ? "inset-s-4" : "inset-e-4",
        shown ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      data-side={side}
      onClick={onClick}
      tabIndex={shown ? 0 : -1}
      type="button"
    >
      <Icon aria-hidden className="size-4 rtl:-scale-x-100" />
    </button>
  );
}
