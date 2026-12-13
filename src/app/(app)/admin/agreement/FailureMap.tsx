import type { Schemas } from "@/api/client";
import { DataSource } from "@/components/DataSource";
import { DEMO_MODE } from "@/lib/demo";

import styles from "./page.module.css";

type Row = Schemas["AgreementRow"];

function Interval({ row }: { row: Row }) {
  if (row.kappa_low != null && row.kappa_high != null && row.kappa !== null) {
    return <>95% CI {row.kappa_low.toFixed(2)} to {row.kappa_high.toFixed(2)}</>;
  }
  if (row.n === 0) return <>No paired reviews yet.</>;
  if (row.both + row.first_only + row.second_only === 0) {
    return <>Too few labels to estimate kappa.</>;
  }
  return <>{row.interval_note || "No interval supplied."}</>;
}

function Category({ row, total, seed }: { row: Row; total: number; seed: boolean }) {
  const count = row.both + row.first_only + row.second_only;
  return (
    <figure className={styles.category} aria-labelledby={row.key}>
      <figcaption id={row.key}>
        <span className="code">{row.key}</span> {row.name}
      </figcaption>
      <div className={styles.values}>
        <div>
          {count} of {total} labeled
          <div className={styles.track} aria-hidden="true">
            <div style={{ width: total ? `${(count / total) * 100}%` : "0%" }} />
          </div>
        </div>
        <div>
          κ {row.kappa === null ? "undefined" : row.kappa.toFixed(2)} · n = {row.n}
          <div className="small muted"><Interval row={row} /></div>
        </div>
      </div>
      {DEMO_MODE ? (
        <DataSource source="paired" />
      ) : (
        <span className="small muted">Paired reviews, all dates.{" "}
          {seed ? "Synthetic seed records included." : "Seed records excluded."}
        </span>
      )}
    </figure>
  );
}

export function FailureMap({ data }: { data: Schemas["AgreementOut"] }) {
  const categories = data.categories.filter((row) => /^[A-Z]\d+$/.test(row.key));
  const layers = [...new Set(categories.map((row) => row.layer_code))];
  return (
    <section className={styles.map} aria-labelledby="failure-map">
      <h2 id="failure-map">Failure map</h2>
      <p className={styles.note}>
        How often did either reviewer apply each code? Each bar starts at zero and ends at the
        share of paired conversations with that label. Each conversation counts once per code.
        Cohen’s kappa (κ) measures agreement beyond chance. The approximate 95% confidence
        intervals use the multinomial delta method. Sparse labels may have no interval.{" "}
        <a href="#paired-counts">See counts and assumptions</a>
      </p>
      <div className={styles.layers}>
        {layers.map((layer) => (
          <section key={layer}>
            <h3>
              Layer {layer}
              {layer === "A" && " · Answer errors"}
              {layer === "B" && " · Clinical reasoning"}
            </h3>
            {categories.filter((row) => row.layer_code === layer).map((row) => (
              <Category row={row} total={data.double_reviewed_conversations} seed={data.include_seed} key={row.key} />
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
