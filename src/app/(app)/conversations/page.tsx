import type { Metadata } from "next";
import Link from "next/link";

import { serverApi } from "@/api/server";
import { PageHeader } from "@/components/PageHeader";
import { dateTime } from "@/lib/format";

import styles from "./page.module.css";

export const metadata: Metadata = { title: "Conversations" };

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

export default async function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{ labeled?: string; source?: string }>;
}) {
  const query = await searchParams;
  const labeled: Labeled = LABELED.some((item) => item.value === query.labeled)
    ? (query.labeled as Labeled)
    : "any";
  const source: Source | undefined =
    query.source === "uploaded" || query.source === "live_chat" ? query.source : undefined;

  const api = await serverApi();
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

  return (
    <>
      <PageHeader title="Which conversations need labels?" />
      <nav className={styles.filters} aria-label="Filters">
        <ul>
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
        <ul>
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
      </nav>

      {data === undefined ? (
        <p className="notice notice-error" role="alert">
          The list could not be loaded. Reload the page to try again.
        </p>
      ) : data.items.length === 0 ? (
        <p className="muted">No conversation matches these filters.</p>
      ) : (
        <>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Conversation</th>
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
                  <td>
                    <Link href={`/conversations/${item.id}`}>{item.title}</Link>
                    {item.has_red_flag && (
                      <>
                        {" "}
                        <span className="tag tag-warning">Red-flag check</span>
                      </>
                    )}
                  </td>
                  <td>{sourceName(item.source)}</td>
                  <td className="num">{item.turn_count}</td>
                  <td className="num">{item.my_label_count}</td>
                  <td>{dateTime(item.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.total > data.items.length && (
            <p className="muted small">
              Showing the newest {data.items.length} of {data.total}.
            </p>
          )}
        </>
      )}
    </>
  );
}
