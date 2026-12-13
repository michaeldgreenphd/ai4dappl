"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";

import { useOverflow } from "@/lib/useOverflow";

import styles from "./TableScroll.module.css";

/*
 * Keeps a table that is wider than the screen inside its own scroll area, so
 * that the page never scrolls sideways. While the table is wider than the
 * screen, the area can be reached and scrolled with the keyboard, and one
 * line above the table says that there is more to the side.
 *
 * `wide` gives a table with many columns a minimum width, so that its columns
 * stay readable on a narrow screen.
 */
export function TableScroll({
  label,
  wide = false,
  children,
}: {
  /* What the table shows. Names the scroll area for a screen reader. */
  label: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const overflowing = useOverflow(ref, "x");
  const hint = useId();

  // A horizontal scroll area becomes the containing scrollport for sticky
  // cells on both axes. Keep the page as the only vertical scrollbar and
  // move the original header within the bounds of the table.
  useEffect(() => {
    const table = ref.current?.querySelector("table");
    const head = table?.tHead;
    if (!overflowing || !table || !head) return;

    const align = () => {
      const top = table.getBoundingClientRect().top + head.offsetTop;
      const limit = table.offsetHeight - head.offsetTop - head.offsetHeight;
      const shift = Math.max(0, Math.min(-top, limit));
      head.style.transform = shift ? `translateY(${shift}px)` : "";
    };

    align();
    const observer = new ResizeObserver(align);
    observer.observe(document.body);
    observer.observe(table);
    observer.observe(head);
    // Shift+Tab can scroll the page before the next scroll event. Place the
    // heading immediately so its previous position cannot cover the new focus.
    table.addEventListener("focusin", align);
    window.addEventListener("scroll", align, { passive: true });
    return () => {
      observer.disconnect();
      table.removeEventListener("focusin", align);
      window.removeEventListener("scroll", align);
      head.style.transform = "";
    };
  }, [overflowing]);

  return (
    <div className={styles.wrap}>
      {overflowing === true && (
        <p id={hint} className={`muted ${styles.hint}`}>
          This table is wider than the screen. Scroll sideways or focus the table and use the arrow
          keys.
        </p>
      )}
      <div
        ref={ref}
        className={styles.scroll}
        data-wide={wide ? "true" : undefined}
        // A table that fits needs no scroll area. Without one, its column
        // headings can stay in view while the page scrolls.
        data-fits={overflowing === false ? "true" : undefined}
        {...(overflowing === true
          ? { role: "region", "aria-label": label, "aria-describedby": hint, tabIndex: 0 }
          : {})}
      >
        {children}
      </div>
    </div>
  );
}
