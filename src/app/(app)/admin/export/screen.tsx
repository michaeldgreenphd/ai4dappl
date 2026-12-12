import type { ReactNode } from "react";

import type { ApiClient, Schemas } from "@/api/client";
import { ExportDownloadLink } from "@/components/ExportDownloadLink";
import { ExportForm } from "@/components/ExportForm";
import { PageHeader } from "@/components/PageHeader";
import { TableCaption } from "@/components/DataSource";
import { TableScroll } from "@/components/TableScroll";
import { DEMO_MODE } from "@/lib/demo";
import { dateTime, plural } from "@/lib/format";

import styles from "./page.module.css";

type Job = Schemas["ExportJobOut"];

const SOURCE_LABELS: Record<string, string> = {
  uploaded: "uploads",
  live_chat: "live chats",
};

/* The filters of an export in a few words. */
function filterText(job: Job): string {
  const filters = job.filters as {
    sources?: string[];
    reviewed_only?: boolean;
    include_seed?: boolean;
  };
  const parts = [
    (filters.sources ?? []).map((source) => SOURCE_LABELS[source] ?? source).join(" and "),
  ];
  if (filters.reviewed_only) {
    parts.push("reviewed only");
  }
  if (filters.include_seed) {
    parts.push("with seed conversations");
  }
  return parts.filter((part) => part !== "").join(", ");
}

function kindLabel(kind: Job["kind"]): string {
  return kind === "training" ? "Training" : "Research";
}

export async function exportScreen(api: ApiClient): Promise<ReactNode> {
  const { data } = await api.GET("/api/v1/admin/exports");
  const title = "Which data do you want to export?";
  if (data === undefined) {
    return (
      <>
        <PageHeader title={title} />
        <p className="notice notice-error" role="alert">
          The exports could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={title}
        lead="An export is a file with one conversation per line: the messages, the labels, the reviews, the model and the consent. It contains no usernames."
      />
      <div className="stack">
        {DEMO_MODE && (
          <p className="notice">
            Downloads contain only the bundled examples. Changes in this browser are excluded.
            Keep the synthetic-demo filename prefix. The records do not identify the demo.
          </p>
        )}
        <ExportForm />
        <p className={styles.note}>
          An export names the model of every conversation. Do not share a file with a reviewer who
          still has conversations to grade. The file is not redacted: read live chats before you
          share them outside the research team.
        </p>
      </div>
      <section className="stack section" aria-labelledby="earlier">
        <h2 id="earlier">Exports so far</h2>
        {data.jobs.length === 0 ? (
          <p className="notice">No export has been created yet. The form above creates one.</p>
        ) : (
          <TableScroll label="Exports so far" wide>
            <table className="table">
              <TableCaption>
                {data.jobs.length} {plural(data.jobs.length, "export", "exports")}, newest first.
                The count is the number of conversations when the export was created.{" "}
                {DEMO_MODE
                  ? "Files contain bundled examples only."
                  : "A download omits conversations whose consent was withdrawn since then."}
              </TableCaption>
              <thead>
                <tr>
                  <th scope="col">Export</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Contains</th>
                  <th scope="col" className="num">
                    Conversations
                  </th>
                  <th scope="col">Created</th>
                  <th scope="col">File</th>
                </tr>
              </thead>
              <tbody>
                {data.jobs.map((job) => (
                  <tr key={job.id}>
                    <th scope="row" className="numeric">
                      Export {job.id}
                    </th>
                    <td>{kindLabel(job.kind)}</td>
                    <td>{filterText(job)}</td>
                    <td className="num">
                      {job.status === "completed" ? (
                        job.record_count
                      ) : (
                        <span className="absent">Not available</span>
                      )}
                    </td>
                    <td className="numeric">
                      {dateTime(job.created_at)} by {job.requested_by}
                    </td>
                    <td>
                      {job.status === "completed" ? (
                        <ExportDownloadLink jobId={job.id} label={`Download export ${job.id}`}>
                          Download
                        </ExportDownloadLink>
                      ) : (
                        <span>Failed. {job.error}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </section>

      <section className="stack section" aria-labelledby="scripts">
        <h2 id="scripts">Reading exports from a script</h2>
        <p className={styles.text}>
          {data.api_token_configured
            ? "A script can list and read these exports with the export token that is set on the server. It cannot create an export."
            : "This is switched off. To switch it on, set EXPORT_API_TOKEN on the server and restart the backend. A script can then list and read these exports with that token."}{" "}
          The file <code>docs/EXPORT_FORMAT.md</code> in the backend repository describes every
          field and the two addresses.
        </p>
      </section>
    </>
  );
}
