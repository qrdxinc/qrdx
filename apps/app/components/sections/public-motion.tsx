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
      word.style.setProperty("--w-d", `${Math.round(index * gap)}ms`);
      word.textContent = part;
      wrap.append(word);
      index += 1;
    }
    text.replaceWith(wrap);
    swaps.push([wrap, text]);
  }
  // The heading's own text nodes back, so React still owns what it rendered.
  return () => {
    for (const [wrap, text] of swaps) wrap.replaceWith(text);
  };
}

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
  const pending = new Map<Element, HTMLElement[]>();
  for (const row of rows) {
    const column = row.querySelector<HTMLElement>(":scope > .hc-in");
    if (!column) continue;
    const blocks = [...column.children].filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        !child.matches("script, style, [data-no-reveal]"),
    );
    if (blocks.length === 0) continue;
    blocks.forEach((block, index) => {
      block.dataset.rv = "0";
      block.style.setProperty(
        "--rv-d",
        `${STAGGER[Math.min(index, STAGGER.length - 1)]}ms`,
      );
    });
    pending.set(row, blocks);
  }
  const done = (block: HTMLElement) => {
    delete block.dataset.rv;
    block.style.removeProperty("--rv-d");
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const blocks = pending.get(entry.target);
        if (!blocks) continue;
        pending.delete(entry.target);
        io.unobserve(entry.target);
        for (const block of blocks) {
          const headings = block.matches("h2")
            ? [block]
            : [...block.querySelectorAll<HTMLElement>(":scope > h2")];
          const restore = headings.map((heading) => {
            heading.dataset.words = "";
            return splitWords(heading);
          });
          block.dataset.rv = "1";
          window.setTimeout(() => {
            done(block);
            for (const heading of headings) delete heading.dataset.words;
            for (const put of restore) put();
          }, 700);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  for (const row of pending.keys()) io.observe(row);
  return () => {
    io.disconnect();
    for (const blocks of pending.values()) blocks.forEach(done);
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
