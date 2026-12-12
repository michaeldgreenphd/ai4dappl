import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { RecordLink, RememberList } from "@/components/ListMemory";
import { PageHeader } from "@/components/PageHeader";
import { TableCaption } from "@/components/DataSource";
import { ReviewPermission } from "@/components/ReviewPermission";
import { TableScroll } from "@/components/TableScroll";
import { dateTime, plural } from "@/lib/format";

import styles from "./page.module.css";

export async function reviewQueueScreen(api: ApiClient): Promise<ReactNode> {
  const { data, response } = await api.GET("/api/v1/review/queue", {
    params: { query: { limit: 100 } },
  });
  if (response?.status === 403) {
    return <ReviewPermission />;
  }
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
      <RememberList name="review" href="/review" />
      {first === undefined ? (
        <p className="notice">
          No conversation is waiting for your review. New uploads and ended chats appear here.
        </p>
      ) : (
        <>
          <p className={styles.start}>
            <Link className="button" href={`/review/${first.id}`}>
              Review the first conversation
            </Link>
          </p>
          <TableScroll label="Conversations waiting for your review" wide>
            <table className="table">
              <TableCaption>
                {data.waiting_total}{" "}
                {plural(data.waiting_total, "conversation is", "conversations are")} waiting for
                your review.
                {data.waiting_total > data.waiting.length
                  ? ` The table shows the first ${data.waiting.length}.`
                  : ""}{" "}
                Conversations that the red-flag check matched come first, then conversations that
                already have one review.
              </TableCaption>
              <thead>
                <tr>
                  <th scope="col">Conversation</th>
                  <th scope="col" className="num">
                    ID
                  </th>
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
                    <th scope="row">
                      <RecordLink name="review" id={item.id}>
                        {item.title || `Conversation ${item.id}`}
                      </RecordLink>
                      {item.has_red_flag && (
                        <>
                          {" "}
                          <span className="tag tag-red-flag">Red-flag check</span>
                        </>
                      )}
                    </th>
                    <td className="num">{item.id}</td>
                    <td className="num">{item.turn_count}</td>
                    <td>{item.has_other_review ? "1, by another reviewer" : "None yet"}</td>
                    <td className="num">{item.my_label_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          <p className={styles.order}>Uploaded conversations and live chats are in one list.</p>
        </>
      )}

      {data.done.length > 0 && (
        <section className="stack section" aria-labelledby="done">
          <h2 id="done">Reviews that you have saved</h2>
          <TableScroll label="Reviews that you have saved">
            <table className={`table ${styles.doneTable}`}>
              <TableCaption>
                {data.done.length} {plural(data.done.length, "review", "reviews")}, the newest
                first. You can open a saved review and change it.
              </TableCaption>
              <thead>
                <tr>
                  <th scope="col">Conversation</th>
                  <th scope="col" className="num">
                    ID
                  </th>
                  <th scope="col">Saved</th>
                </tr>
              </thead>
              <tbody>
                {data.done.map((item) => (
                  <tr key={item.id}>
                    <th scope="row">
                      <RecordLink name="review" id={item.id}>
                        {item.title || `Conversation ${item.id}`}
                      </RecordLink>
                    </th>
                    <td className="num">{item.id}</td>
                    <td className="numeric">{dateTime(item.reviewed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </section>
      )}
    </>
  );
}
