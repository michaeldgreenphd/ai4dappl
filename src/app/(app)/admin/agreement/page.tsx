import type { Metadata } from "next";
import Link from "next/link";

import type { Schemas } from "@/api/client";
import { serverApi } from "@/api/server";
import { PageHeader } from "@/components/PageHeader";
import { percent, plural } from "@/lib/format";

import styles from "./page.module.css";

export const metadata: Metadata = { title: "Agreement" };

/* Kappa with two decimals, or "n/a" when it is not defined. */
function kappa(value: number | null): string {
  return value === null ? "n/a" : value.toFixed(2);
}

function CategoryRows({ rows }: { rows: Schemas["AgreementRow"][] }) {
  return rows.map((row) => (
    <tr key={row.key}>
      <th scope="row" className={styles.name}>
        {/^[A-Z]\d+$/.test(row.key) && <span className="code">{row.key}</span>} {row.name}
      </th>
      <td className="num">{row.both}</td>
      <td className="num">{row.first_only + row.second_only}</td>
      <td className="num">{row.neither}</td>
      <td className="num">{percent(row.percent_agreement)}</td>
      <td className="num">{kappa(row.kappa)}</td>
    </tr>
  ));
}

export default async function AgreementPage({
  searchParams,
}: {
  searchParams: Promise<{ seed?: string }>;
}) {
  const includeSeed = (await searchParams).seed === "1";
  const api = await serverApi();
  const { data } = await api.GET("/api/v1/admin/agreement", {
    params: { query: { include_seed: includeSeed } },
  });
  const title = "How often do two reviewers agree?";
  if (data === undefined) {
    return (
      <>
        <PageHeader title={title} />
        <p className="notice notice-error" role="alert">
          The agreement figures could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }
  const n = data.double_reviewed_conversations;
  const summary = data.categories.filter((row) => !/^[A-Z]\d+$/.test(row.key));
  const layers = [...new Set(data.categories.map((row) => row.layer_code))].filter(
    (code): code is string => code !== null,
  );

  return (
    <>
      <PageHeader
        title={title}
        lead={
          <>
            {n} {plural(n, "conversation has", "conversations have")} two reviews
            {includeSeed ? ", synthetic seed conversations included. " : ". "}
            {includeSeed ? (
              <Link href="/admin/agreement">Leave the seed conversations out</Link>
            ) : (
              <Link href="/admin/agreement?seed=1">Include the synthetic seed conversations</Link>
            )}
          </>
        }
      />
      {includeSeed && n > 0 && (
        <p className={`notice ${styles.synthetic}`}>
          The seed conversations are synthetic, and so are the reviews that the demo data adds to
          them. With them included, the figures show how this page works. They do not show how
          well clinicians agree.
        </p>
      )}
      {n === 0 ? (
        <p className="muted">
          No conversation has two reviews yet, so there is nothing to compare.
        </p>
      ) : (
        <>
          <table className="table">
            <caption className={styles.caption}>
              Failure labels, taxonomy version {data.taxonomy_version}. Each number is a count of
              conversations out of {n}.
            </caption>
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col" className="num">
                  Both applied it
                </th>
                <th scope="col" className="num">
                  One applied it
                </th>
                <th scope="col" className="num">
                  Neither
                </th>
                <th scope="col" className="num">
                  Agreement
                </th>
                <th scope="col" className="num">
                  Cohen&apos;s kappa
                </th>
              </tr>
            </thead>
            <tbody>
              <CategoryRows rows={summary} />
            </tbody>
            {layers.map((layer) => (
              <tbody key={layer}>
                <tr>
                  <th scope="colgroup" colSpan={6} className={styles.group}>
                    Layer {layer}
                  </th>
                </tr>
                <CategoryRows
                  rows={data.categories.filter(
                    (row) => row.layer_code === layer && /^[A-Z]\d+$/.test(row.key),
                  )}
                />
              </tbody>
            ))}
          </table>
          <p className={styles.note}>
            Agreement is the share of conversations where both reviewers made the same choice.
            Kappa corrects that share for agreement by chance: 1 is full agreement and 0 is what
            chance would give. &quot;n/a&quot; marks a kappa that is not defined.{" "}
            {data.method_note}
          </p>

          <section className="stack section" aria-labelledby="grades">
            <h2 id="grades">Grades</h2>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Grade</th>
                  <th scope="col" className="num">
                    Same grade
                  </th>
                  <th scope="col" className="num">
                    Within one point
                  </th>
                  <th scope="col" className="num">
                    Cohen&apos;s kappa
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.grades.map((row) => (
                  <tr key={row.key}>
                    <th scope="row" className={styles.name}>
                      {row.name}
                    </th>
                    <td className="num">{percent(row.percent_agreement)}</td>
                    <td className="num">
                      {row.within_one === null ? "" : percent(row.within_one)}
                    </td>
                    <td className="num">{kappa(row.kappa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className={styles.note}>
              For the graded scales, kappa uses linear weights: a larger gap between the two
              grades counts more. For the fit to the patient&apos;s constraints it uses no weights,
              because &quot;none stated&quot; is not a point on a scale.
            </p>
          </section>

          {data.directions.length > 0 && (
            <section className="stack section" aria-labelledby="directions">
              <h2 id="directions">Direction on two-sided categories</h2>
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Category</th>
                    <th scope="col" className="num">
                      Both applied it
                    </th>
                    <th scope="col" className="num">
                      Same direction
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.directions.map((row) => (
                    <tr key={row.category_code}>
                      <th scope="row" className={styles.name}>
                        <span className="code">{row.category_code}</span> {row.category_name}
                      </th>
                      <td className="num">{row.n}</td>
                      <td className="num">
                        {row.n === 0 ? "" : `${row.same_direction} of ${row.n}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}
    </>
  );
}
