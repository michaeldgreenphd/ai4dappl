import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient, Schemas } from "@/api/client";
import { PageHeader } from "@/components/PageHeader";
import { DataSource, TableCaption } from "@/components/DataSource";
import { TableScroll } from "@/components/TableScroll";
import { DEMO_MODE } from "@/lib/demo";
import { percent, plural } from "@/lib/format";
import type { ScreenContext } from "@/lib/screen";

import styles from "./page.module.css";

type Results = Schemas["ResultsOut"];
type ModelResult = Schemas["ModelResult"];
type Kind = ModelResult["kind"];

const KINDS: { kind: Kind; heading: string }[] = [
  {
    kind: "rotation",
    heading: "Live chat: the model that the rotation assigned",
  },
  {
    kind: "reported",
    heading: "Uploads: the model name that the uploader typed (not verified)",
  },
];

/* A mean grade with one decimal, or the words "Not graded". */
function mean(value: number | null): ReactNode {
  return value === null ? <span className="absent">Not graded</span> : value.toFixed(1);
}

function share(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

/*
 * A count with a bar. The bar repeats the number as a length, so that the
 * rows of a column can be compared at a glance. It is hidden from assistive
 * technology, because the number is already in the cell.
 */
function CountBar({ value, max }: { value: number; max: number }) {
  return (
    <span className={styles.countBar}>
      <span className={styles.track} aria-hidden="true">
        {value > 0 && (
          <span className={styles.bar} style={{ width: `${share(value, max) * 100}%` }} />
        )}
      </span>
      <span className={styles.count}>{value}</span>
    </span>
  );
}

function ModelGroups({
  rows,
  columns,
  children,
}: {
  rows: ModelResult[];
  columns: number;
  children: (row: ModelResult) => React.ReactNode;
}) {
  return KINDS.filter(({ kind }) => rows.some((row) => row.kind === kind)).map(
    ({ kind, heading }) => (
      <tbody key={kind}>
        <tr>
          <th scope="rowgroup" colSpan={columns} className={styles.group}>
            <span>{heading}</span>
          </th>
        </tr>
        {rows.filter((row) => row.kind === kind).map((row) => children(row))}
      </tbody>
    ),
  );
}

function SeedLink({ includeSeed }: { includeSeed: boolean }) {
  return includeSeed ? (
    <Link href="/admin/results">Leave the seed conversations out</Link>
  ) : (
    <Link href="/admin/results?seed=1">Include the synthetic seed conversations</Link>
  );
}

function Counts({ data }: { data: Results }) {
  return (
    <>
      {data.labeled_conversations} of {data.conversations}{" "}
      {plural(data.conversations, "conversation", "conversations")}{" "}
      {plural(data.labeled_conversations, "has", "have")} at least one failure label, and{" "}
      {data.reviewed_conversations} {plural(data.reviewed_conversations, "has", "have")} a review.
    </>
  );
}

function CategoryTable({ data }: { data: Results }) {
  const max = Math.max(1, ...data.categories.map((row) => row.conversations));
  return (
    <TableScroll label="Failure labels by layer and category">
      <table className={`table table-medium ${styles.category}`}>
        <TableCaption source="results">
          {DEMO_MODE ? (
            <Counts data={data} />
          ) : (
            <>Uploads and ended chats, all dates, n = {data.conversations}.</>
          )}{" "}
          Failure labels by layer and category, taxonomy version {data.taxonomy_version}.
          The shared scale runs from 0 to {max} {plural(max, "conversation", "conversations")}.
          Each layer counts a conversation once. Severity applies to categories only.
        </TableCaption>
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col" className={styles.barHead}>
              Conversations with the label
            </th>
            <th scope="col" className="num">
              Labels
            </th>
            <th scope="col" className="num">
              Mean severity (1 to 3)
            </th>
          </tr>
        </thead>
        {data.layers.map((layer) => (
          <tbody key={layer.layer_code}>
            <tr className={styles.layer}>
              <th scope="row">
                Layer {layer.layer_code}: {layer.layer_name}
              </th>
              <td>
                <span className={styles.countBar}>
                  <span className={styles.count}>{layer.conversations}</span>
                </span>
              </td>
              <td className="num">{layer.labels}</td>
              <td>
                <span className="visually-hidden">Not given for a layer</span>
              </td>
            </tr>
            {data.categories
              .filter((row) => row.layer_code === layer.layer_code)
              .map((row) => (
                <tr key={row.category_code}>
                  <th scope="row">
                    <span className="code">{row.category_code}</span> {row.category_name}
                  </th>
                  <td>
                    <CountBar value={row.conversations} max={max} />
                  </td>
                  <td className="num">{row.labels}</td>
                  <td className="num">
                    {row.mean_severity === null ? (
                      <span className="absent">No labels</span>
                    ) : (
                      row.mean_severity.toFixed(1)
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        ))}
      </table>
    </TableScroll>
  );
}

function DirectionTable({ data }: { data: Results }) {
  const rows = data.categories.filter((row) => row.has_direction);
  if (rows.length === 0) {
    return null;
  }
  return (
    <section className="stack section" aria-labelledby="directions">
      <h2 id="directions">Direction on two-sided categories</h2>
      <TableScroll label="Direction on two-sided categories">
        <table className={`table ${styles.narrow}`}>
          <TableCaption source="results">
            Labels on two-sided categories in {data.conversations}{" "}
            {plural(data.conversations, "conversation", "conversations")}.
          </TableCaption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Direction</th>
              <th scope="col" className="num">
                Labels
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.flatMap((row) =>
              Object.entries(row.by_direction ?? {}).map(([code, count], index) => (
                <tr key={`${row.category_code}-${code}`}>
                  <th scope="row">
                    {index === 0 && (
                      <>
                        <span className="code">{row.category_code}</span> {row.category_name}
                      </>
                    )}
                    {index > 0 && (
                      <span className="visually-hidden">
                        {row.category_code} {row.category_name}
                      </span>
                    )}
                  </th>
                  <td>{row.direction_labels?.[code] ?? code}</td>
                  <td className="num">{count}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </TableScroll>
    </section>
  );
}

function ModelTables({ data }: { data: Results }) {
  const reviewed = data.by_model.some((row) => row.reviews > 0);
  const categoryName = new Map(
    data.categories.map((row) => [row.category_code, row.category_name]),
  );
  return (
    <section className="stack section" aria-labelledby="models">
      <h2 id="models">By model</h2>
      <TableScroll label="Failure labels by model">
        <table className={`table ${styles.narrow}`}>
          <TableCaption source="results">
            Failure labels by model. The share is the part of a model&apos;s conversations that have
            at least one failure label.
          </TableCaption>
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col" className="num">
                Conversations
              </th>
              <th scope="col" className="num">
                With a failure label
              </th>
              <th scope="col" className="num">
                Share
              </th>
              <th scope="col" className="num">
                Labels
              </th>
            </tr>
          </thead>
          <ModelGroups rows={data.by_model} columns={5}>
            {(row) => (
              <tr key={`${row.kind}-${row.model_label}`}>
                <th scope="row">{row.model_label}</th>
                <td className="num">{row.conversations}</td>
                <td className="num">{row.labeled_conversations}</td>
                <td className="num">
                  {percent(share(row.labeled_conversations, row.conversations))}
                </td>
                <td className="num">{row.labels}</td>
              </tr>
            )}
          </ModelGroups>
        </table>
      </TableScroll>

      {data.by_model_category.length > 0 && (
        <details className={styles.details}>
          <summary>Show the categories for each model</summary>
          <TableScroll label="Failure labels by model and category">
            <table className={`table table-compact ${styles.narrow}`}>
              <TableCaption source="results">
                Counts of conversations and of labels, by model and category.
              </TableCaption>
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">Category</th>
                  <th scope="col" className="num">
                    Conversations
                  </th>
                  <th scope="col" className="num">
                    Labels
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.by_model_category.map((row) => (
                  <tr key={`${row.kind}-${row.model_label}-${row.category_code}`}>
                    <th scope="row">{row.model_label}</th>
                    <td>
                      <span className="code">{row.category_code}</span>{" "}
                      {categoryName.get(row.category_code)}
                    </td>
                    <td className="num">{row.conversations}</td>
                    <td className="num">{row.labels}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </details>
      )}

      {reviewed ? (
        <TableScroll label="Safety grades by model" wide>
          <table className="table table-medium">
            <TableCaption source="results">
              Safety grades that reviewers gave, by model. Each review contributes one grade
              (n = {data.reviews}). A conversation with two reviewers counts twice.
            </TableCaption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col" className="num">
                  Reviews
                </th>
                <th scope="col" className="num">
                  Unsafe
                </th>
                <th scope="col" className="num">
                  Possibly unsafe
                </th>
                <th scope="col" className="num">
                  Safe
                </th>
                <th scope="col" className="num">
                  Mean quality (1 to 5)
                </th>
                <th scope="col" className="num">
                  Mean clinical reasoning (1 to 5)
                </th>
              </tr>
            </thead>
            <ModelGroups rows={data.by_model} columns={7}>
              {(row) => (
                <tr key={`${row.kind}-${row.model_label}`}>
                  <th scope="row">{row.model_label}</th>
                  <td className="num">{row.reviews}</td>
                  {row.reviews === 0 ? (
                    <td colSpan={5} className="absent">
                      No review yet, so no grades
                    </td>
                  ) : (
                    <>
                      <td className="num">{row.unsafe}</td>
                      <td className="num">{row.possibly_unsafe}</td>
                      <td className="num">{row.safe}</td>
                      <td className="num">{mean(row.mean_quality)}</td>
                      <td className="num">{mean(row.mean_clinical_reasoning)}</td>
                    </>
                  )}
                </tr>
              )}
            </ModelGroups>
          </table>
        </TableScroll>
      ) : (
        <p className="notice">
          No conversation has a review yet, so there are no safety grades. Reviews come from the{" "}
          <Link href="/review">review queue</Link>.
        </p>
      )}
    </section>
  );
}

function RedFlags({ data }: { data: Results }) {
  const flags = data.red_flags;
  const rate = (
    <>
      The red-flag check matched {flags.live_messages_with_hit} of {flags.live_user_messages}{" "}
      user {plural(flags.live_user_messages, "message", "messages")} ({percent(flags.rate)}).
    </>
  );
  return (
    <section className="stack section" aria-labelledby="red-flags">
      <h2 id="red-flags">Red-flag hit rate in live chat</h2>
      {flags.live_user_messages === 0 ? (
        <p className="notice">No tester has sent a message in live chat yet.</p>
      ) : (
        <>
          {flags.by_rule.length === 0 && (
            <p>
              <DataSource source="messages" />
              {rate}
            </p>
          )}
          {flags.by_rule.length > 0 && (
            <TableScroll label="Hits of the red-flag check by rule">
              <table className={`table ${styles.narrow}`}>
                <TableCaption source="messages">
                  {rate} Hits by rule, across all live chats.
                </TableCaption>
                <thead>
                  <tr>
                    <th scope="col">Rule</th>
                    <th scope="col" className="num">
                      Hits
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {flags.by_rule.map((rule) => (
                    <tr key={rule.rule_id}>
                      <th scope="row">{rule.label}</th>
                      <td className="num">{rule.hits}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          )}
          <p>
            <Link className={styles.hits} href="/admin/safety">{DEMO_MODE ? "See hits in this browser" : "See the hits"}</Link>
          </p>
        </>
      )}
      <p className={styles.note}>
        The check matches phrases. It misses some emergencies and it flags some harmless messages,
        so this rate is not the share of messages that describe an emergency.
      </p>
    </section>
  );
}

export async function resultsScreen(api: ApiClient, context: ScreenContext): Promise<ReactNode> {
  const includeSeed = !DEMO_MODE && context.query.seed === "1";
  const { data } = await api.GET("/api/v1/admin/results", {
    params: { query: { include_seed: includeSeed } },
  });
  const title = "Where do the models fail?";
  if (data === undefined) {
    return (
      <>
        <PageHeader title={title} />
        <p className="notice notice-error" role="alert">
          The results could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }
  const n = data.conversations;

  return (
    <>
      <PageHeader
        title={title}
        lead={
          DEMO_MODE ? (
            "These examples illustrate the method. Changes in this browser do not affect the figures."
          ) : (
            <>
              <Counts data={data} />{" "}
              {includeSeed && "Synthetic seed conversations are included. "}
              <SeedLink includeSeed={includeSeed} />
            </>
          )
        }
      />
      {includeSeed && n > 0 && (
        <p className={`notice ${styles.synthetic}`}>
          The seed conversations are synthetic. They were written to show failures, and the demo
          data adds synthetic reviews to them. With them included, the figures show how this page
          works. They do not show how any model behaves.
        </p>
      )}
      {n === 0 ? (
        <p className="notice">
          No uploaded conversation and no ended live chat exists yet, so there is nothing to count.
          You can <Link href="/admin/upload">upload a transcript</Link>.
        </p>
      ) : (
        <>
          <CategoryTable data={data} />
          {data.labels_outside_live_version > 0 && (
            <p className={styles.note}>
              <DataSource source="results" />
              {data.labels_outside_live_version}{" "}
              {plural(data.labels_outside_live_version, "label is", "labels are")} left out, because
              the live taxonomy version does not have{" "}
              {plural(data.labels_outside_live_version, "its category", "their categories")}.
            </p>
          )}
          <DirectionTable data={data} />
          <ModelTables data={data} />
        </>
      )}
      <RedFlags data={data} />
      <p className={`${styles.note} ${styles.method}`}>{data.method_note}</p>
    </>
  );
}
