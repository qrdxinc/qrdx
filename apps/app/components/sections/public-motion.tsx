"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * The public pages' page-wide motion (styles/clean-motion.css), the same
 * voice as the marketing site's, in the core's own code:
 * - rows wholly below the fold when the page loads: their blocks rise 10 px
 *   and fade in once when they come into view, a row's blocks a beat apart;
 *   the frame (the column's hairlines and nodes) never moves. Nothing the
 *   reader already sees is hidden, and without JS nothing is.
 * - a section's heading in such a row arrives word by word out of a light
 *   blur (under 400 ms in all); its own text nodes are put back after.
 * - the header is clear at the very top and glass once the page scrolls.
 * - the main buttons carry a soft light that follows a fine pointer.
 * Reduced motion: none of it (the header still turns to glass, at once).
 */

/** A row's blocks, one beat after another (ms). */
const STAGGER = [0, 60, 105, 140, 165, 185];
/** Per heading word (ms), capped so a heading is said in under 400 ms. */
const WORD_GAP = 30;
const WORD_TIME = 300;

function splitWords(heading: HTMLElement): () => void {
  const swaps: [HTMLElement, Text][] = [];
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim()) texts.push(node as Text);
  }
  let index = 0;
  const count = texts.reduce(
    (sum, text) => sum + (text.textContent?.trim().split(/\s+/).length ?? 0),
    0,
  );
  const gap = Math.min(WORD_GAP, (400 - WORD_TIME) / Math.max(1, count - 1));
  for (const text of texts) {
    const wrap = document.createElement("span");
    for (const part of (text.textContent ?? "").split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        wrap.append(part);
        continue;
      }
      const word = document.createElement("span");
      word.className = "qx-w";
      word.textContent = part;
      wrap.append(word);
      word.animate(
        [
          { opacity: 0, filter: "blur(4px)", transform: "translateY(6px)" },
          { opacity: 1, filter: "blur(0)", transform: "none" },
        ],
        {
          duration: WORD_TIME,
          delay: Math.round(index * gap),
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
          fill: "backwards",
        },
      );
      index += 1;
    }
    text.replaceWith(wrap);
    swaps.push([wrap, text]);
  }
  // The heading's own text nodes back, so React still owns what it rendered
  // (only split once it is on screen, long after it hydrated).
  return () => {
    for (const [wrap, text] of swaps) wrap.replaceWith(text);
  };
}

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

/**
 * Rows wholly below the fold: each block gets a paused animation whose first
 * frame (faded, 10 px down) holds until the row comes into view, then plays.
 * Web Animations rather than attributes, so nothing React rendered changes
 * (a part that hydrates later still matches its server HTML).
 */
function revealRows(page: Element): () => void {
  const fold = window.innerHeight;
  const rows = [
    ...page.querySelectorAll<HTMLElement>("main .hc-row, #cta .hc-row"),
  ].filter(
    (row) =>
      !row.closest("[data-no-reveal]") &&
      !row.querySelector(".hc-row") &&
      row.getBoundingClientRect().top > fold,
  );
  const pending = new Map<Element, { block: HTMLElement; rise: Animation }[]>();
  for (const row of rows) {
    const column = row.querySelector<HTMLElement>(":scope > .hc-in");
    if (!column) continue;
    const blocks = [...column.children].filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        !child.matches("script, style, [data-no-reveal]"),
    );
    if (blocks.length === 0) continue;
    pending.set(
      row,
      blocks.map((block, index) => {
        const heading = block.matches("h2");
        const rise = block.animate(
          heading
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [
                { opacity: 0, transform: "translateY(10px)" },
                { opacity: 1, transform: "none" },
              ],
          {
            duration: heading ? 1 : 400,
            delay: STAGGER[Math.min(index, STAGGER.length - 1)],
            easing: EASE_OUT,
            fill: "backwards",
          },
        );
        rise.pause();
        return { block, rise };
      }),
    );
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const blocks = pending.get(entry.target);
        if (!blocks) continue;
        pending.delete(entry.target);
        io.unobserve(entry.target);
        for (const { block, rise } of blocks) {
          const headings = block.matches("h2")
            ? [block]
            : [...block.querySelectorAll<HTMLElement>(":scope > h2")];
          const restore = headings.map((heading) => splitWords(heading));
          rise.play();
          if (restore.length > 0) {
            window.setTimeout(() => {
              for (const put of restore) put();
            }, 700);
          }
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  for (const row of pending.keys()) io.observe(row);
  return () => {
    io.disconnect();
    for (const blocks of pending.values()) {
      for (const { rise } of blocks) rise.cancel();
    }
  };
}

export function PublicMotion() {
  // Again on every page the shell shows (it stays mounted between them).
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    const page = document.querySelector(".qx-public");
    const header = document.querySelector<HTMLElement>(".hc-top");
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const onScroll = () => {
      if (!header) return;
      const top = window.scrollY < 8;
      if (top) header.dataset.top = "";
      else delete header.dataset.top;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    // After the first paint, so the measuring doesn't hold the page's load.
    let stopReveal: (() => void) | undefined;
    const frame = requestAnimationFrame(() => {
      if (page && !reduced) stopReveal = revealRows(page);
    });

    // The main buttons' light under a fine pointer.
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const onMove = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest<HTMLElement>(".qx-public .hc-b.pri");
      if (!button) return;
      const box = button.getBoundingClientRect();
      button.style.setProperty("--mx", `${event.clientX - box.left}px`);
      button.style.setProperty("--my", `${event.clientY - box.top}px`);
    };
    if (fine.matches && !reduced) {
      document.addEventListener("pointermove", onMove, { passive: true });
    }

    return () => {
      cancelAnimationFrame(frame);
      stopReveal?.();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointermove", onMove);
      if (header) delete header.dataset.top;
    };
  }, [pathname]);
  return null;
}
