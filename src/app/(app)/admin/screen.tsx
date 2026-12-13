import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { DataSource } from "@/components/DataSource";
import { PageHeader } from "@/components/PageHeader";
import { plural } from "@/lib/format";
import { navFor } from "@/lib/roles";

import styles from "./page.module.css";

type Item = { count: number; text: string; href?: string; action?: string };

export async function adminOverviewScreen(api: ApiClient): Promise<ReactNode> {
  const { data } = await api.GET("/api/v1/admin/overview");
  if (data === undefined) {
    return (
      <>
        <PageHeader title="What needs attention?" />
        <p className="notice notice-error" role="alert">
          The overview could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }

  const items: Item[] = [
    {
      count: data.awaiting_first_review,
      text: plural(
        data.awaiting_first_review,
        "conversation is waiting for its first review",
        "conversations are waiting for their first review",
      ),
      href: "/review",
      action: "Open the review queue",
    },
    {
      count: data.awaiting_second_review,
      text: plural(
        data.awaiting_second_review,
        "conversation is waiting for its second review",
        "conversations are waiting for their second review",
      ),
    },
    {
      count: data.red_flag_conversations_unreviewed,
      text: plural(
        data.red_flag_conversations_unreviewed,
        "conversation with a red-flag hit has no review yet",
        "conversations with a red-flag hit have no review yet",
      ),
    },
    {
      count: data.unlabeled_uploads,
      text: plural(
        data.unlabeled_uploads,
        "uploaded conversation has no labels yet",
        "uploaded conversations have no labels yet",
      ),
      href: "/conversations?source=uploaded",
      action: "Open the conversations",
    },
    {
      count: data.pending_proposals,
      text: plural(
        data.pending_proposals,
        "category proposal is waiting for a decision",
        "category proposals are waiting for a decision",
      ),
      href: "/admin/taxonomy",
      action: "Open the proposals",
    },
  ];
  const sections = navFor("admin").filter((item) => item.href !== "/admin");

  return (
    <>
      <PageHeader title="What needs attention?" />
      <DataSource />
      <ul className={styles.attention}>
        {items.map((item) => (
          <li key={item.text} className={item.count === 0 ? styles.none : undefined}>
            <span className={styles.count}>{item.count}</span>
            <span>
              {item.text}
              {item.href !== undefined && item.count > 0 && (
                <>
                  {". "}
                  <Link href={item.href}>{item.action}</Link>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.context}>
        The red-flag check recorded {data.red_flag_hits_last_7_days}{" "}
        {plural(data.red_flag_hits_last_7_days, "rule match", "rule matches")} in live chat in the last 7
        days (<Link href="/admin/safety">see the hits</Link>). The platform holds{" "}
        {data.conversations_total}{" "}
        {plural(data.conversations_total, "conversation", "conversations")}: {data.uploaded_total}{" "}
        uploaded and {data.live_chat_total} from live chat.
      </p>
      {sections.length > 0 && (
        <nav className={styles.sections} aria-label="Admin pages">
          <h2 className={styles.sectionsHeading}>Go to</h2>
          <ul className={styles.sectionList}>
            {sections.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
                {item.about !== undefined && <span className="muted"> {item.about}</span>}
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
