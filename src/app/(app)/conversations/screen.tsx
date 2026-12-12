import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { RecordLink, RememberList } from "@/components/ListMemory";
import { PageHeader } from "@/components/PageHeader";
import { DataSource, TableCaption } from "@/components/DataSource";
import { ReviewPermission } from "@/components/ReviewPermission";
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

/* The number of conversations on one page of the list. */
export const PAGE_SIZE = 50;

type Labeled = (typeof LABELED)[number]["value"];
type Source = "uploaded" | "live_chat";

function sourceName(source: string): string {
  return source === "live_chat" ? "Live chat" : "Uploaded";
}

/* The page that the address asks for. Any other value means the first page. */
function pageNumber(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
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

  const page = pageNumber(query.page);
  const offset = (page - 1) * PAGE_SIZE;

  const { data, response } = await api.GET("/api/v1/conversations", {
    params: { query: { labeled, source, limit: PAGE_SIZE, offset } },
  });
  if (response?.status === 403) {
    return <ReviewPermission />;
  }

  /* The address of the list with these filters. A change of a filter leads to
   * the first page, because the page numbers belong to one set of filters. */
  function href(next: { labeled?: string; source?: string; page?: number }): string {
    const params = new URLSearchParams();
    const nextLabeled = next.labeled ?? labeled;
    const nextSource = next.source ?? source ?? "";
    const nextPage = next.page ?? 1;
    if (nextLabeled !== "any") {
      params.set("labeled", nextLabeled);
    }
    if (nextSource !== "") {
      params.set("source", nextSource);
    }
    if (nextPage > 1) {
      params.set("page", String(nextPage));
    }
    const text = params.toString();
    return text === "" ? "/conversations" : `/conversations?${text}`;
  }

  const filtered = labeled !== "any" || source !== undefined;
  const active = [
    labeled !== "any" ? LABELED.find((item) => item.value === labeled)?.label : null,
    source !== undefined ? sourceName(source) : null,
  ].filter((name) => name !== null);
  const total = data?.total ?? 0;
  const shown = data?.items.length ?? 0;
  const pages = Math.ceil(total / PAGE_SIZE);
  const count = filtered
    ? `${total} ${plural(total, "conversation matches", "conversations match")} ` +
      `the ${plural(active.length, "filter", "filters")} ${active.join(" and ")}`
    : `${total} ${plural(total, "conversation", "conversations")}`;

  return (
    <>
      <PageHeader title="Which conversations need labels?" />
      <RememberList name="conversations" href={href({ page })} />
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

      {data !== undefined && shown === 0 && <DataSource />}
      {data === undefined ? (
        <p className="notice notice-error" role="alert">
          <span className="notice-title">Not loaded.</span> The list could not be loaded. Reload the
          page to try again.
        </p>
      ) : total > 0 && shown === 0 ? (
        <p className="notice">
          The list has no page {page}.{" "}
          {filtered
            ? `${count}, and they fit on ${pages} ${plural(pages, "page", "pages")}.`
            : `It has ${count} on ${pages} ${plural(pages, "page", "pages")}.`}{" "}
          <Link href={href({})}>Show the newest conversations</Link>
        </p>
      ) : shown === 0 ? (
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
        <>
          <TableScroll label="Conversations" wide>
            <table className="table">
              <TableCaption>
                {count}, the newest first.
                {total > shown ? ` This page shows ${offset + 1} to ${offset + shown}.` : ""}
              </TableCaption>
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
                      <RecordLink name="conversations" id={item.id}>
                        {item.title}
                      </RecordLink>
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
          {pages > 1 && (
            <nav className={styles.pages} aria-label="Pages of the list">
              <p>
                Page {page} of {pages}
              </p>
              <ul>
                {page > 1 && (
                  <li>
                    <Link className="button button-secondary" href={href({ page: page - 1 })}>
                      Newer conversations
                    </Link>
                  </li>
                )}
                {page < pages && (
                  <li>
                    <Link className="button button-secondary" href={href({ page: page + 1 })}>
                      Older conversations
                    </Link>
                  </li>
                )}
              </ul>
            </nav>
          )}
        </>
      )}
    </>
  );
}
