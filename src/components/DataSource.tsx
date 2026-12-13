import type { ReactNode } from "react";

import { DEMO_MODE } from "@/lib/demo";

import styles from "./DataSource.module.css";

const ORIGINS = {
  local: "Records in this browser, all dates.",
  results: "Bundled uploads and ended chats, all dates at capture.",
  paired: "Bundled conversations with two reviews, all dates at capture.",
  messages: "Bundled chat messages, all dates at capture.",
  export: "Bundled records only, all dates at capture.",
};

type Source = keyof typeof ORIGINS;

/* Keep the disclosure with the numbers, including when a table is read on its own. */
export function DataSource({ source = "local" }: { source?: Source }) {
  if (!DEMO_MODE) {
    return null;
  }
  return (
    <span className={`small muted ${styles.source}`}>
      <strong>Synthetic demo data</strong>
      {ORIGINS[source]}
    </span>
  );
}

export function TableCaption({ source, children }: { source?: Source; children: ReactNode }) {
  return (
    <caption>
      <DataSource source={source} />
      {children}
    </caption>
  );
}
