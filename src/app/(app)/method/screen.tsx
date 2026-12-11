import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { PageHeader } from "@/components/PageHeader";
import { DEMO_MODE } from "@/lib/demo";

import styles from "./page.module.css";

// Only labelers can request the live taxonomy. The explanation stands on its own.
async function examples(api: ApiClient): Promise<ReactNode> {
  const unavailable = (
    <p role="status">The category examples could not load. Reload the page to try again.</p>
  );
  try {
    const { data: user } = await api.GET("/api/v1/auth/me");
    if (!user) return unavailable;
    if (user.role === "tester") return null;

    const { data } = await api.GET("/api/v1/taxonomy");
    if (!data) return unavailable;
    const categories = data.layers.flatMap((layer) =>
      layer.categories.filter((category) => category.has_direction).slice(0, 1),
    );
    if (!categories.length) return null;
    return (
      <div className="stack-tight">
        <p>
          Two-sided examples from <Link href="/taxonomy">taxonomy version {data.version}</Link>
        </p>
        <ul className="stack-tight">
          {categories.map((category) => (
            <li key={category.code}>
              <code>{category.code}</code> <strong>{category.name}</strong>
              <p>{category.directions.map((direction) => direction.label).join(" or ")}</p>
            </li>
          ))}
        </ul>
      </div>
    );
  } catch {
    return unavailable;
  }
}

export async function methodScreen(api: ApiClient): Promise<ReactNode> {
  const twoSided = await examples(api);
  return (
    <article className="reading stack-loose">
      <PageHeader
        title="How do we measure failures in medical AI?"
        lead="Reviewers read the same conversation separately. The review form hides the model name and the other review."
      />

      <figure aria-label="From a conversation to a comparison">
        <ol className={styles.flow}>
          <li>
            <a className="target" href="#selection">Ended chat or upload</a>
            <span aria-hidden="true">→</span>
          </li>
          <li>
            <a className="target" href="#labels">Two reviews</a>
            <span aria-hidden="true">→</span>
          </li>
          <li>
            <a className="target" href="#agreement">Agreement by category</a>
          </li>
        </ol>
        {DEMO_MODE && <figcaption className={`small muted ${styles.source}`}>Synthetic demo data</figcaption>}
      </figure>

      <section className="stack" aria-labelledby="selection">
        <h2 id="selection" tabIndex={-1}>Which conversations enter review?</h2>
        <p>
          Taking part is voluntary. Chat requires research consent. Permission to train models is optional.
        </p>
        <p>
          Testers can withdraw either permission. Later exports for that use exclude earlier chats.
          Withdrawal cannot recall copies already downloaded.
        </p>
        <p>
          A chat with an answer enters review when the tester ends it or it times out.
          Admins can upload synthetic or de-identified conversations with research permission.
        </p>
        <p>
          The queue puts red-flag matches first. A match alone cannot establish an error.
          This selected sample cannot tell us the error rate across all medical chats.
        </p>
      </section>

      <section className="stack" aria-labelledby="labels">
        <h2 id="labels" tabIndex={-1}>What does a label mean?</h2>
        <p>
          The taxonomy groups possible failures by category. A reviewer can label a whole conversation,
          one turn or two turns. A two-sided category also requires a direction.
        </p>
        <p>
          <strong>Layer A</strong> describes errors in the answer, such as recommending too high
          or too low a level of care.
        </p>
        <p>
          <strong>Layer B</strong> describes the clinical reasoning visible in the answer.
          Over-trusting means accepting an implausible account without question. Under-trusting means
          dismissing a credible patient report without a clinical reason.
        </p>
        {twoSided}
      </section>

      <section className="stack" aria-labelledby="agreement">
        <h2 id="agreement" tabIndex={-1}>How do labels become agreement figures?</h2>
        <p>
          <strong>n</strong> counts conversations with at least two reviews. The calculation compares
          the first two. It matches codes across taxonomy versions.
        </p>
        <p>
          Each reviewer counts once per category, even with repeated labels. Agreement is the share
          of conversations where both used the code or neither did. We compare directions only when both used it.
        </p>
        <p>
          <strong>Cohen’s kappa</strong> adjusts for chance matches using the rates of applying
          the code in first and second reviews. Zero means chance agreement, one means full agreement
          and negative values mean less agreement than chance.
        </p>
        <p>
          Kappa assumes a fixed pair, but reviewers can change between conversations.
          Small samples can give unstable estimates. If everyone always makes the same choice,
          kappa is undefined.
        </p>
        <p>Reviewers can agree and still be wrong.</p>
      </section>

      <section className="stack" aria-labelledby="demo">
        <h2 id="demo">What does the demo show?</h2>
        <p>
          The demo uses synthetic conversations, labels and reviews. Replies follow a script.
          Results and agreement come from a fixed example, even after edits in your browser.
        </p>
        <p>
          The study server calculates figures from stored records. It excludes synthetic seed
          conversations by default. Demo figures provide no evidence about patients, models or clinicians.
        </p>
      </section>
    </article>
  );
}
