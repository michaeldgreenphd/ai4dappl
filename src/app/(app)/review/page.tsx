import type { Metadata } from "next";
import Link from "next/link";

import { serverApi } from "@/api/server";
import { PageHeader } from "@/components/PageHeader";
import { dateTime, plural } from "@/lib/format";

import styles from "./page.module.css";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewQueuePage() {
  const api = await serverApi();
  const { data } = await api.GET("/api/v1/review/queue", { params: { query: { limit: 100 } } });
  const header = (
    <PageHeader
      title="Which conversations are waiting for your review?"
      lead="Each conversation gets two reviews from two reviewers. You do not see which model wrote the answers, or the other review."
    />
  );
  if (data === undefined) {
    return (
      <>
        {header}
        <p className="notice notice-error" role="alert">
          The queue could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }
  const first = data.waiting[0];

  return (
    <>
      {header}
      {first === undefined ? (
        <p className="muted">No conversation is waiting for your review.</p>
      ) : (
        <>
          <p className={styles.start}>
            <Link className="button" href={`/review/${first.id}`}>
              Review the first conversation
            </Link>
            <span className="muted small">
              {data.waiting_total} {plural(data.waiting_total, "conversation is", "conversations are")}{" "}
              waiting.
            </span>
          </p>
          <table className="table">
            <caption className="visually-hidden">Conversations waiting for your review</caption>
            <thead>
              <tr>
                <th scope="col">Conversation</th>
                <th scope="col" className="num">
                  Turns
                </th>
                <th scope="col">Reviews so far</th>
                <th scope="col" className="num">
                  Your labels
                </th>
              </tr>
            </thead>
            <tbody>
              {data.waiting.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link href={`/review/${item.id}`}>{item.title || `Conversation ${item.id}`}</Link>
                    {item.has_red_flag && (
                      <>
                        {" "}
                        <span className="tag tag-warning">Red-flag check</span>
                      </>
                    )}
                  </td>
                  <td className="num">{item.turn_count}</td>
                  <td>{item.has_other_review ? "One, by another reviewer" : "None"}</td>
                  <td className="num">{item.my_label_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.order}>
            {data.waiting_total > data.waiting.length
              ? `Showing the first ${data.waiting.length} of ${data.waiting_total}. `
              : ""}
            Conversations that the red-flag check matched come first, then conversations that
            already have one review. Uploaded conversations and live chats are in one list.
          </p>
        </>
      )}

      {data.done.length > 0 && (
        <section className="stack section" aria-labelledby="done">
          <h2 id="done">Reviews that you have saved</h2>
          <ul className={styles.done}>
            {data.done.map((item) => (
              <li key={item.id}>
                <Link href={`/review/${item.id}`}>{item.title || `Conversation ${item.id}`}</Link>{" "}
                <span className="muted small">saved {dateTime(item.reviewed_at)}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">You can open a saved review and change it.</p>
        </section>
      )}
    </>
  );
}
