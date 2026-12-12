import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient, Schemas } from "@/api/client";
import { PageHeader } from "@/components/PageHeader";
import { TableCaption } from "@/components/DataSource";
import { TableScroll } from "@/components/TableScroll";
import { DEMO_MODE } from "@/lib/demo";
import { percent, plural } from "@/lib/format";
import type { ScreenContext } from "@/lib/screen";

import { FailureMap } from "./FailureMap";
import styles from "./page.module.css";

/* Kappa with two decimals, or the words "Not defined". */
function kappa(value: number | null): ReactNode {
  return value === null ? <span className="absent">Not defined</span> : value.toFixed(2);
}

function CategoryRows({ rows }: { rows: Schemas["AgreementRow"][] }) {
  return rows.map((row) => (
    <tr key={row.key}>
      <th scope="row">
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

export async function agreementScreen(api: ApiClient, context: ScreenContext): Promise<ReactNode> {
  const includeSeed = !DEMO_MODE && context.query.seed === "1";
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
          DEMO_MODE ? (
            "These examples illustrate the method. Changes in this browser do not affect the figures."
          ) : (
            <>
              {n} {plural(n, "conversation has", "conversations have")} two reviews
              {includeSeed ? ", synthetic seed conversations included. " : ". "}
              {includeSeed ? (
                <Link href="/admin/agreement">Leave the seed conversations out</Link>
              ) : (
                <Link href="/admin/agreement?seed=1">Include the synthetic seed conversations</Link>
              )}
            </>
          )
        }
      />
      {includeSeed && n > 0 && (
        <p className={`notice ${styles.synthetic}`}>
          The seed conversations are synthetic, and so are the reviews that the demo data adds to
          them. With them included, the figures show how this page works. They do not show how well
          clinicians agree.
        </p>
      )}
      <FailureMap data={data} />
      <h2 id="paired-counts">Paired counts</h2>
      {n === 0 ? (
        <p className="notice">
          No conversation has two reviews yet, so there is nothing to compare. A conversation gets
          its second review from the <Link href="/review">review queue</Link>.
        </p>
      ) : (
        <>
          <TableScroll label="Agreement on failure labels" wide>
            <table className="table">
              <TableCaption source="paired">
                Failure labels, taxonomy version {data.taxonomy_version}. Each count is a number of
                conversations out of the {n} with two reviews. Kappa runs from below 0 to 1.
              </TableCaption>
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
                    <th scope="rowgroup" colSpan={6} className={styles.group}>
                      <span>Layer {layer}</span>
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
          </TableScroll>
          <p className={styles.note}>
            Agreement is the share of conversations where both reviewers made the same choice. Kappa
            corrects that share for agreement by chance: 1 is full agreement and 0 is what chance
            would give. &quot;Not defined&quot; marks a kappa that cannot be computed.{" "}
            {data.method_note}
          </p>

          <section className="stack section" aria-labelledby="grades">
            <h2 id="grades">Grades</h2>
            <TableScroll label="Agreement on grades">
              <table className="table">
                <TableCaption source="paired">
                  Grades of the {n} {plural(n, "conversation", "conversations")} with two reviews.
                </TableCaption>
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
                      <th scope="row">{row.name}</th>
                      <td className="num">{percent(row.percent_agreement)}</td>
                      <td className="num">
                        {row.within_one === null ? (
                          <span className="absent">Not applicable</span>
                        ) : (
                          percent(row.within_one)
                        )}
                      </td>
                      <td className="num">{kappa(row.kappa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <p className={styles.note}>
              For the graded scales, kappa uses linear weights: a larger gap between the two grades
              counts more. For the fit to the patient&apos;s constraints it uses no weights, because
              &quot;none stated&quot; is not a point on a scale. For the same reason &quot;within
              one point&quot; does not apply to it.
            </p>
          </section>

          {data.directions.length > 0 && (
            <section className="stack section" aria-labelledby="directions">
              <h2 id="directions">Direction on two-sided categories</h2>
              <TableScroll label="Agreement on direction">
                <table className="table">
                  <TableCaption source="paired">
                    Counts of conversations. The direction can be compared only where both reviewers
                    applied the category.
                  </TableCaption>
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
                        <th scope="row">
                          <span className="code">{row.category_code}</span> {row.category_name}
                        </th>
                        <td className="num">{row.n}</td>
                        <td className="num">
                          {row.n === 0 ? (
                            <span className="absent">Not applicable</span>
                          ) : (
                            `${row.same_direction} of ${row.n}`
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            </section>
          )}
        </>
      )}
    </>
  );
}
