import type { Metadata } from "next";
import Link from "next/link";

import { serverApi } from "@/api/server";
import { PageHeader } from "@/components/PageHeader";
import { SystemPromptForm } from "@/components/SystemPromptForm";
import { dateTime, plural } from "@/lib/format";

import styles from "./page.module.css";

export const metadata: Metadata = { title: "Safety" };

const SOURCE_LABEL: Record<string, string> = { uploaded: "Uploaded", live_chat: "Live chat" };

export default async function SafetyPage() {
  const api = await serverApi();
  const [hits, prompts] = await Promise.all([
    api.GET("/api/v1/admin/red-flags", { params: { query: { limit: 50 } } }),
    api.GET("/api/v1/admin/system-prompts"),
  ]);
  const header = (
    <PageHeader
      title="Which messages did the red-flag check match?"
      lead="The red-flag check looks for phrases that can point to an emergency in every message that a tester sends. On a match, the tester sees the emergency guidance above the answer."
    />
  );
  if (hits.data === undefined || prompts.data === undefined) {
    return (
      <>
        {header}
        <p className="notice notice-error" role="alert">
          The safety page could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }
  const active = prompts.data.find((prompt) => prompt.is_active);
  const earlier = prompts.data.filter((prompt) => !prompt.is_active);

  return (
    <>
      {header}
      {hits.data.length === 0 ? (
        <p className="muted">The check has matched no message yet.</p>
      ) : (
        <table className="table">
          <caption className="visually-hidden">Recent red-flag hits, newest first</caption>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Rule</th>
              <th scope="col">Matched phrase</th>
              <th scope="col">Conversation</th>
              <th scope="col">Reviewed</th>
            </tr>
          </thead>
          <tbody>
            {hits.data.map((hit) => (
              <tr key={hit.id}>
                <td className={styles.when}>{dateTime(hit.created_at)}</td>
                <td>{hit.label}</td>
                <td>{hit.matched_text}</td>
                <td>
                  <Link href={`/conversations/${hit.conversation_id}`}>
                    {hit.conversation_title || `Conversation ${hit.conversation_id}`}
                  </Link>
                  <span className="muted small">
                    {" "}
                    {SOURCE_LABEL[hit.source] ?? hit.source}, message {hit.turn_index + 1}
                  </span>
                </td>
                <td>{hit.reviewed ? "Yes" : "Not yet"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className={styles.limits}>
        The table shows the {hits.data.length} most recent{" "}
        {plural(hits.data.length, "hit", "hits")}. The check matches phrases. It misses some
        emergencies and it matches some harmless messages, so a short list here does not show that
        the conversations were safe.
      </p>

      <section className="stack section" aria-labelledby="system-prompt">
        <h2 id="system-prompt">Shared system prompt</h2>
        {active === undefined ? (
          <p className="notice">
            No system prompt is in use. A tester cannot start a conversation until a version is
            saved.
          </p>
        ) : (
          <p className={styles.note}>
            Version {active.version} is in use since {dateTime(active.created_at)}
            {active.note !== "" ? `: ${active.note}` : "."} A stored version is never edited. Each
            conversation records the version that it used.
          </p>
        )}
        <SystemPromptForm key={active?.version ?? 0} current={active?.text ?? ""} />
        {earlier.length > 0 && (
          <details className={styles.earlier}>
            <summary>
              {earlier.length} earlier {plural(earlier.length, "version", "versions")}
            </summary>
            <ol className={styles.versions}>
              {earlier.map((prompt) => (
                <li key={prompt.id}>
                  <p className={styles.versionHead}>
                    Version {prompt.version}, {dateTime(prompt.created_at)}
                    {prompt.note !== "" ? `: ${prompt.note}` : ""}
                  </p>
                  <p className={styles.versionText}>{prompt.text}</p>
                </li>
              ))}
            </ol>
          </details>
        )}
      </section>
    </>
  );
}
