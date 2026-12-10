import type { ReactNode } from "react";

import styles from "./PageHeader.module.css";

/*
 * The top of a page: the question that the page answers, the scope that it
 * covers, and the links that belong to the whole page.
 *
 * - `title` is the question, as the one heading of the page.
 * - `lead` is one or two sentences of context, or the record and its place
 *   in the work.
 * - `actions` are links for the whole page, for example the way back.
 */
export function PageHeader({
  title,
  lead,
  actions,
}: {
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <h1>{title}</h1>
      {lead !== undefined && <p className={styles.lead}>{lead}</p>}
      {actions !== undefined && <p className={styles.actions}>{actions}</p>}
    </header>
  );
}
