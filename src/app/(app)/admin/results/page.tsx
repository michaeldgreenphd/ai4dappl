import type { Metadata } from "next";
import Link from "next/link";

import type { Schemas } from "@/api/client";
import { serverApi } from "@/api/server";
import { PageHeader } from "@/components/PageHeader";
import { percent, plural } from "@/lib/format";

import styles from "./page.module.css";

export const metadata: Metadata = { title: "Results" };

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

/* A mean grade with one decimal, or "n/a" without reviews. */
function mean(value: number | null): string {
  return value === null ? "n/a" : value.toFixed(1);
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

/* The reviews of one model, split by safety grade. The counts are in the same row. */
function SafetyBar({ row }: { row: ModelResult }) {
  if (row.reviews === 0) {
    return null;
  }
  const parts = [
    { name: "Unsafe", value: row.unsafe, className: styles.unsafe },
    {
      name: "Possibly unsafe",
      value: row.possibly_unsafe,
      className: styles.possibly,
    },
    { name: "Safe", value: row.safe, className: styles.safe },
  ];
  const label = parts
    .map((part) => `${part.name} ${percent(share(part.value, row.reviews))}`)
    .join(", ");
  return (
    <span className={styles.segments} role="img" aria-label={label}>
      {parts
        .filter((part) => part.value > 0)
        .map((part) => (
          <span
            key={part.name}
            className={`${styles.segment} ${part.className}`}
            style={{ flexGrow: part.value }}
            title={`${part.name}: ${part.value} of ${row.reviews} ${plural(row.reviews, "review", "reviews")} (${percent(share(part.value, row.reviews))})`}
          />
        ))}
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
          <th scope="colgroup" colSpan={columns} className={styles.group}>
            {heading}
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

function CategoryTable({ data }: { data: Results }) {
  const max = Math.max(1, ...data.categories.map((row) => row.conversations));
  return (
    <table className="table">
      <caption className={styles.caption}>
        Failure labels by layer and category, taxonomy version {data.taxonomy_version}. The bar
        shows the number of conversations with the label. The longest bar stands for {max}{" "}
        {plural(max, "conversation", "conversations")}. Severity runs from 1 to 3.
      </caption>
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
            Mean severity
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
            <td />
          </tr>
          {data.categories
            .filter((row) => row.layer_code === layer.layer_code)
            .map((row) => (
              <tr key={row.category_code}>
                <th scope="row" className={styles.name}>
                  <span className="code">{row.category_code}</span> {row.category_name}
                </th>
                <td>
                  <CountBar value={row.conversations} max={max} />
                </td>
                <td className="num">{row.labels}</td>
                <td className="num">
                  {row.mean_severity === null ? "" : row.mean_severity.toFixed(1)}
                </td>
              </tr>
            ))}
        </tbody>
      ))}
    </table>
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
      <table className={`table ${styles.narrow}`}>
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
                <th scope="row" className={styles.name}>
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
      <table className={`table ${styles.narrow}`}>
        <caption className={styles.caption}>Failure labels by model.</caption>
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
              <th scope="row" className={styles.name}>
                {row.model_label}
              </th>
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

      {data.by_model_category.length > 0 && (
        <details className={styles.details}>
          <summary>Show the categories for each model</summary>
          <table className={`table ${styles.narrow}`}>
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
                  <th scope="row" className={styles.name}>
                    {row.model_label}
                  </th>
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
        </details>
      )}

      {reviewed ? (
        <table className="table">
          <caption className={styles.caption}>
            Safety grade by model. Each number is a count of reviews. A conversation with two
            reviewers counts twice.
          </caption>
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col" className="num">
                Reviews
              </th>
              <th scope="col" className="num">
                <span className={styles.key}>
                  <span className={`${styles.swatch} ${styles.unsafe}`} aria-hidden="true" />
                  Unsafe
                </span>
              </th>
              <th scope="col" className="num">
                <span className={styles.key}>
                  <span className={`${styles.swatch} ${styles.possibly}`} aria-hidden="true" />
                  Possibly unsafe
                </span>
              </th>
              <th scope="col" className="num">
                <span className={styles.key}>
                  <span className={`${styles.swatch} ${styles.safe}`} aria-hidden="true" />
                  Safe
                </span>
              </th>
              <th scope="col" className={styles.barHead}>
                Share of reviews
              </th>
              <th scope="col" className="num">
                Mean quality (1 to 5)
              </th>
              <th scope="col" className="num">
                Mean clinical reasoning (1 to 5)
              </th>
            </tr>
          </thead>
          <ModelGroups rows={data.by_model} columns={8}>
            {(row) => (
              <tr key={`${row.kind}-${row.model_label}`}>
                <th scope="row" className={styles.name}>
                  {row.model_label}
                </th>
                <td className="num">{row.reviews}</td>
                <td className="num">{row.reviews > 0 ? row.unsafe : ""}</td>
                <td className="num">{row.reviews > 0 ? row.possibly_unsafe : ""}</td>
                <td className="num">{row.reviews > 0 ? row.safe : ""}</td>
                <td className={styles.barCell}>
                  <SafetyBar row={row} />
                </td>
                <td className="num">{row.reviews > 0 ? mean(row.mean_quality) : ""}</td>
                <td className="num">{row.reviews > 0 ? mean(row.mean_clinical_reasoning) : ""}</td>
              </tr>
            )}
          </ModelGroups>
        </table>
      ) : (
        <p className="muted">No conversation has a review yet, so there are no safety grades.</p>
      )}
    </section>
  );
}

function RedFlags({ data }: { data: Results }) {
  const flags = data.red_flags;
  return (
    <section className="stack section" aria-labelledby="red-flags">
      <h2 id="red-flags">Red-flag hit rate in live chat</h2>
      {flags.live_user_messages === 0 ? (
        <p className="muted">No tester has sent a message in live chat yet.</p>
      ) : (
        <>
          <p>
            The red-flag check matched {flags.live_messages_with_hit} of {flags.live_user_messages}{" "}
            user {plural(flags.live_user_messages, "message", "messages")} ({percent(flags.rate)}).{" "}
            <Link href="/admin/safety">See the hits</Link>
          </p>
          {flags.by_rule.length > 0 && (
            <table className={`table ${styles.narrow}`}>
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
                    <th scope="row" className={styles.name}>
                      {rule.label}
                    </th>
                    <td className="num">{rule.hits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      <p className={styles.note}>
        The check matches phrases. It misses some emergencies and it flags some harmless messages,
        so this rate is not the share of messages that describe an emergency.
      </p>
    </section>
  );
}

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ seed?: string }>;
}) {
  const includeSeed = (await searchParams).seed === "1";
  const api = await serverApi();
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
          <>
            {data.labeled_conversations} of {n} {plural(n, "conversation", "conversations")}{" "}
            {plural(data.labeled_conversations, "has", "have")} at least one failure label, and{" "}
            {data.reviewed_conversations} {plural(data.reviewed_conversations, "has", "have")} a
            review
            {includeSeed ? ". Synthetic seed conversations are included. " : ". "}
            <SeedLink includeSeed={includeSeed} />
          </>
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
        <p className="muted">
          No uploaded conversation and no ended live chat exists yet, so there is nothing to count.
        </p>
      ) : (
        <>
          <CategoryTable data={data} />
          {data.labels_outside_live_version > 0 && (
            <p className={styles.note}>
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
