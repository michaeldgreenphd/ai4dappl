"use client";

import { type ReactNode, useRef } from "react";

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

  return (
    <div className={styles.wrap}>
      {overflowing === true && (
        <p className={`muted ${styles.hint}`}>
          This table is wider than the screen. Scroll it sideways to see every column.
        </p>
      )}
      <div
        ref={ref}
        className={styles.scroll}
        data-wide={wide ? "true" : undefined}
        // A table that fits needs no scroll area. Without one, its column
        // headings can stay in view while the page scrolls.
        data-fits={overflowing === false ? "true" : undefined}
        {...(overflowing === true ? { role: "region", "aria-label": label, tabIndex: 0 } : {})}
      >
        {children}
      </div>
    </div>
  );
}
