import type { ReactNode } from "react";

import styles from "./PageHeader.module.css";

/*
 * The heading of a page states the question that the page answers.
 * The optional lead is one sentence of context.
 */
export function PageHeader({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <header className={styles.header}>
      <h1>{title}</h1>
      {lead !== undefined && <p className={styles.lead}>{lead}</p>}
    </header>
  );
}
