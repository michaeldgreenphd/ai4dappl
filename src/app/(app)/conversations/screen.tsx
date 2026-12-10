import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { RememberList } from "@/components/ListMemory";
import { PageHeader } from "@/components/PageHeader";
import { TableScroll } from "@/components/TableScroll";
import { dateTime, plural } from "@/lib/format";
import type { ScreenContext } from "@/lib/screen";

import styles from "./page.module.css";

const LABELED = [
  { value: "any", label: "All" },
  { value: "not_by_me", label: "Not labeled by you" },
  { value: "by_me", label: "Labeled by you" },
] as const;
const SOURCES = [
  { value: "", label: "Any source" },
  { value: "uploaded", label: "Uploaded" },
  { value: "live_chat", label: "Live chat" },
] as const;

type Labeled = (typeof LABELED)[number]["value"];
type Source = "uploaded" | "live_chat";

function sourceName(source: string): string {
  return source === "live_chat" ? "Live chat" : "Uploaded";
}

export async function conversationsScreen(
  api: ApiClient,
  context: ScreenContext,
): Promise<ReactNode> {
  const query = context.query;
  const labeled: Labeled = LABELED.some((item) => item.value === query.labeled)
    ? (query.labeled as Labeled)
    : "any";
  const source: Source | undefined =
    query.source === "uploaded" || query.source === "live_chat" ? query.source : undefined;

  const { data } = await api.GET("/api/v1/conversations", {
    params: { query: { labeled, source, limit: 200 } },
  });

  function href(next: { labeled?: string; source?: string }): string {
    const params = new URLSearchParams();
    const nextLabeled = next.labeled ?? labeled;
    const nextSource = next.source ?? source ?? "";
    if (nextLabeled !== "any") {
      params.set("labeled", nextLabeled);
    }
    if (nextSource !== "") {
      params.set("source", nextSource);
    }
    const text = params.toString();
    return text === "" ? "/conversations" : `/conversations?${text}`;
  }

  const filtered = labeled !== "any" || source !== undefined;
  const active = [
    labeled !== "any" ? LABELED.find((item) => item.value === labeled)?.label : null,
    source !== undefined ? sourceName(source) : null,
  ].filter((name) => name !== null);

  return (
    <>
      <PageHeader title="Which conversations need labels?" />
      <RememberList name="conversations" href={href({})} />
      <nav className={styles.filters} aria-label="Filters">
        <div className={styles.filter}>
          <span id="filter-labels" className={styles.filterName}>
            Your labels
          </span>
          <ul aria-labelledby="filter-labels">
            {LABELED.map((item) => (
              <li key={item.value}>
                <Link
                  href={href({ labeled: item.value })}
                  aria-current={labeled === item.value ? "true" : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.filter}>
          <span id="filter-source" className={styles.filterName}>
            Source
          </span>
          <ul aria-labelledby="filter-source">
            {SOURCES.map((item) => (
              <li key={item.value}>
                <Link
                  href={href({ source: item.value })}
                  aria-current={(source ?? "") === item.value ? "true" : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {filtered && (
          <Link className={styles.clear} href="/conversations">
            Clear the filters
          </Link>
        )}
      </nav>

      {data === undefined ? (
        <p className="notice notice-error" role="alert">
          <span className="notice-title">Not loaded.</span> The list could not be loaded. Reload the
          page to try again.
        </p>
      ) : data.items.length === 0 ? (
        filtered ? (
          <p className="notice">
            No conversation matches the filters {active.join(" and ")}.{" "}
            <Link href="/conversations">Clear the filters</Link>
          </p>
        ) : (
          <p className="notice">
            There are no conversations yet. An admin can upload conversations, and an ended chat
            appears here too.
          </p>
        )
      ) : (
        <TableScroll label="Conversations" wide>
          <table className="table">
            <caption>
              {filtered
                ? `${data.total} ${plural(data.total, "conversation matches", "conversations match")} ` +
                  `the ${plural(active.length, "filter", "filters")} ${active.join(" and ")}`
                : `${data.total} ${plural(data.total, "conversation", "conversations")}`}
              , the newest first.
              {data.total > data.items.length
                ? ` The table shows the newest ${data.items.length}.`
                : ""}
            </caption>
            <thead>
              <tr>
                <th scope="col">Conversation</th>
                <th scope="col" className="num">
                  ID
                </th>
                <th scope="col">Source</th>
                <th scope="col" className="num">
                  Turns
                </th>
                <th scope="col" className="num">
                  Your labels
                </th>
                <th scope="col">Added</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    <Link href={`/conversations/${item.id}`}>{item.title}</Link>
                    {item.has_red_flag && (
                      <>
                        {" "}
                        <span className="tag tag-red-flag">Red-flag check</span>
                      </>
                    )}
                  </th>
                  <td className="num">{item.id}</td>
                  <td>{sourceName(item.source)}</td>
                  <td className="num">{item.turn_count}</td>
                  <td className="num">{item.my_label_count}</td>
                  <td className={`numeric ${styles.when}`}>{dateTime(item.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
    </>
  );
}
