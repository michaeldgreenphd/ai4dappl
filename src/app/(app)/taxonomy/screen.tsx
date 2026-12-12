import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { PageHeader } from "@/components/PageHeader";
import { TableCaption } from "@/components/DataSource";
import { ReviewPermission } from "@/components/ReviewPermission";
import { TableScroll } from "@/components/TableScroll";
import { plural } from "@/lib/format";

import styles from "./page.module.css";

const STATUS: Record<string, string> = {
  pending: "Waiting for a decision",
  accepted: "Accepted",
  rejected: "Not accepted",
};

export async function taxonomyScreen(api: ApiClient): Promise<ReactNode> {
  const [taxonomy, proposals] = await Promise.all([
    api.GET("/api/v1/taxonomy"),
    api.GET("/api/v1/proposals"),
  ]);
  if (taxonomy.response?.status === 403) {
    return <ReviewPermission />;
  }
  if (taxonomy.data === undefined) {
    return (
      <>
        <PageHeader title="What does each failure category mean?" />
        <p className="notice notice-error" role="alert">
          The taxonomy could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }
  const live = taxonomy.data;

  return (
    <>
      <PageHeader
        title="What does each failure category mean?"
        lead={
          <>
            Taxonomy version {live.version}. A two-sided category takes a direction.{" "}
            <Link href="/taxonomy/propose">Propose a category that is missing</Link>
          </>
        }
      />
      <nav aria-label="Categories" className={styles.jump}>
        {live.layers.map((layer) => (
          <p key={layer.code}>
            <span className="muted">Layer {layer.code}: </span>
            {layer.categories.map((category) => (
              <a key={category.id} href={`#${category.code}`} title={category.name}>
                {category.code}
                <span className="visually-hidden"> {category.name}</span>
              </a>
            ))}
          </p>
        ))}
      </nav>

      {live.layers.map((layer) => (
        <section key={layer.code} className={styles.layer} aria-labelledby={`layer-${layer.code}`}>
          <h2 id={`layer-${layer.code}`}>
            Layer {layer.code}: {layer.name}
          </h2>
          <p className={styles.layerAbout}>{layer.description}</p>
          {layer.categories.map((category) => (
            <article key={category.id} id={category.code} className={styles.category}>
              <h3>
                <span className="code">{category.code}</span> {category.name}
                {category.has_direction && (
                  <>
                    {" "}
                    <span className="tag">two-sided</span>
                  </>
                )}
              </h3>
              <p>{category.definition}</p>
              <dl className={styles.details}>
                <dt>Good practice</dt>
                <dd>{category.good_practice}</dd>
                <dt>Example</dt>
                <dd>{category.example}</dd>
                {category.boundaries !== "" && (
                  <>
                    <dt>Nearby categories</dt>
                    <dd>{category.boundaries}</dd>
                  </>
                )}
                {category.has_direction && (
                  <>
                    <dt>Directions</dt>
                    <dd>
                      <ul>
                        {category.directions.map((direction) => (
                          <li key={direction.code}>
                            <strong>{direction.label}</strong>
                            {direction.description ? `: ${direction.description}` : ""}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </>
                )}
                <dt>Severity</dt>
                <dd>
                  <ul>
                    {Object.entries(category.severity_scale).map(([level, text]) => (
                      <li key={level}>
                        <strong>{level}</strong>: {text}
                      </li>
                    ))}
                  </ul>
                </dd>
              </dl>
            </article>
          ))}
        </section>
      ))}

      <section className={styles.layer} aria-labelledby="your-proposals">
        <h2 id="your-proposals">Your proposals</h2>
        {proposals.data === undefined || proposals.data.length === 0 ? (
          <p className={`notice ${styles.proposals}`}>
            You have not proposed a category. A proposal goes to the admins and does not change the
            taxonomy until they publish a new version.{" "}
            <Link href="/taxonomy/propose">Propose a category</Link>
          </p>
        ) : (
          <div className={styles.proposals}>
            <TableScroll label="Your proposals" wide>
              <table className="table">
                <TableCaption>
                  {proposals.data.length} {plural(proposals.data.length, "proposal", "proposals")}{" "}
                  that you sent, newest first.
                </TableCaption>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Layer</th>
                    <th scope="col">Status</th>
                    <th scope="col">Note from the admin</th>
                  </tr>
                </thead>
                <tbody>
                  {proposals.data.map((proposal) => (
                    <tr key={proposal.id}>
                      <th scope="row">{proposal.name}</th>
                      <td>{proposal.layer_code}</td>
                      <td>
                        {STATUS[proposal.status] ?? proposal.status}
                        {proposal.accepted_code !== null &&
                          ` as ${proposal.accepted_code} in version ${proposal.accepted_in_version}`}
                      </td>
                      <td>{proposal.decision_note || <span className="absent">No note</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </div>
        )}
      </section>
    </>
  );
}
