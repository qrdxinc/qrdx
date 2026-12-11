"use client";

import { useEffect, useState } from "react";

/** How far below the scroll area's top a section counts as the one being read. */
const READING_LINE = 120;

/**
 * "On this page": the page's sections as anchor links, pinned beside them
 * from 1400 px (styles/clean-account-settings.css .qs-toc; hidden below, where the
 * column needs the width). The section being read is marked.
 */
export function AccountToc({
  label,
  sections,
}: {
  label: string;
  sections: { id: string; title: string }[];
}) {
  const [current, setCurrent] = useState(sections[0]?.id ?? null);

  useEffect(() => {
    // The app frame scrolls its page column from 768 px; the window below.
    const scroller = document.querySelector<HTMLElement>("[data-app-scroll]");
    const target: HTMLElement | Window =
      scroller && scroller.scrollHeight > scroller.clientHeight
        ? scroller
        : window;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const top =
        target === window
          ? 0
          : (target as HTMLElement).getBoundingClientRect().top;
      let reading = sections[0]?.id ?? null;
      for (const { id } of sections) {
        const element = document.getElementById(id);
        if (
          element &&
          element.getBoundingClientRect().top - top <= READING_LINE
        ) {
          reading = id;
        }
      }
      setCurrent(reading);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      target.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sections]);

  return (
    <nav aria-label={label} className="qs-toc">
      <p aria-hidden>{label}</p>
      <ol>
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a
              aria-current={current === id ? "true" : undefined}
              href={`#${id}`}
            >
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
