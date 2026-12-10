"use client";

import { type ReactNode, useRef } from "react";

import { useOverflow } from "@/lib/useOverflow";

import styles from "./LabelingView.module.css";

/*
 * The conversation next to the form that judges it. On a wide screen the
 * conversation stays in view while the page scrolls through the form. A
 * conversation that is taller than the screen scrolls inside this area, and
 * the area can then be reached and scrolled with the keyboard.
 */
export function EvidencePane({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const scrolls = useOverflow(ref, "y");
  return (
    <section
      ref={ref}
      className={styles.evidence}
      aria-label="Conversation"
      tabIndex={scrolls === true ? 0 : undefined}
    >
      {children}
    </section>
  );
}
