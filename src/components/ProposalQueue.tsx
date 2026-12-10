"use client";

import { useState } from "react";

import { api, errorMessage, type Schemas } from "@/api/client";
import { plural } from "@/lib/format";
import { useRefresh } from "@/lib/refresh";

import styles from "./ProposalQueue.module.css";

type Versions = Schemas["TaxonomyVersionsOut"];

/* The names of the categories that the draft has and the live version lacks. */
function addedCategories(versions: Versions): string[] {
  const liveCodes = new Set(
    (versions.live?.layers ?? []).flatMap((layer) => layer.categories.map((c) => c.code)),
  );
  return (versions.draft?.layers ?? []).flatMap((layer) =>
    layer.categories
      .filter((category) => !liveCodes.has(category.code))
      .map((category) => `${category.code} ${category.name}`),
  );
}

/*
 * The proposal queue and the draft version. Accepting a proposal adds it to
 * the draft. Only publishing the draft changes the live taxonomy.
 */
export function ProposalQueue({
  pending,
  versions,
}: {
  pending: Schemas["ProposalAdmin"][];
  versions: Versions;
}) {
  const refresh = useRefresh();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [names, setNames] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /* The action that waits for a second click, because it cannot be undone. */
  const [confirming, setConfirming] = useState<"publish" | "discard" | null>(null);

  async function act(action: () => Promise<{ error?: unknown }>, failure: string) {
    setError(null);
    setConfirming(null);
    setBusy(true);
    try {
      const result = await action();
      if (result.error !== undefined) {
        setError(errorMessage(result.error, failure));
        return;
      }
      refresh();
    } catch {
      setError(`${failure} The backend cannot be reached.`);
    } finally {
      setBusy(false);
    }
  }

  const accept = (proposal: Schemas["ProposalAdmin"]) =>
    act(
      () =>
        api.POST("/api/v1/admin/proposals/{proposal_id}/accept", {
          params: { path: { proposal_id: proposal.id } },
          body: {
            name: (names[proposal.id] ?? proposal.name).trim() || null,
            note: notes[proposal.id] ?? "",
          },
        }),
      "The proposal was not accepted.",
    );
  const reject = (proposal: Schemas["ProposalAdmin"]) =>
    act(
      () =>
        api.POST("/api/v1/admin/proposals/{proposal_id}/reject", {
          params: { path: { proposal_id: proposal.id } },
          body: { note: notes[proposal.id] ?? "" },
        }),
      "The proposal was not rejected.",
    );
  const publish = () =>
    act(() => api.POST("/api/v1/admin/taxonomy/draft/publish"), "The draft was not published.");
  const discard = () =>
    act(() => api.DELETE("/api/v1/admin/taxonomy/draft"), "The draft was not discarded.");

  const added = addedCategories(versions);

  return (
    <div className="stack-loose">
      {error !== null && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      {pending.length === 0 ? (
        <p className="muted">No proposal is waiting for a decision.</p>
      ) : (
        <ul className={styles.queue}>
          {pending.map((proposal) => (
            <li key={proposal.id} className={styles.proposal}>
              <h2 className={styles.name}>
                {proposal.name}
                {proposal.has_direction && (
                  <>
                    {" "}
                    <span className="tag">two-sided</span>
                  </>
                )}
              </h2>
              <p className="muted small">
                Proposed by {proposal.proposed_by} for layer {proposal.layer_code}
                {proposal.source_conversation_id !== null &&
                  `, from conversation ${proposal.source_conversation_id}`}
              </p>
              <p>{proposal.definition}</p>
              <dl className={styles.details}>
                {proposal.good_practice !== "" && (
                  <>
                    <dt>Good practice</dt>
                    <dd>{proposal.good_practice}</dd>
                  </>
                )}
                {proposal.example !== "" && (
                  <>
                    <dt>Example</dt>
                    <dd>{proposal.example}</dd>
                  </>
                )}
                {proposal.rationale !== "" && (
                  <>
                    <dt>Why the current categories do not cover it</dt>
                    <dd>{proposal.rationale}</dd>
                  </>
                )}
                {proposal.has_direction && (
                  <>
                    <dt>Directions</dt>
                    <dd>{proposal.directions.map((d) => d.label).join(", ")}</dd>
                  </>
                )}
              </dl>
              <div className={styles.decision}>
                <div className="field">
                  <label className="label" htmlFor={`name-${proposal.id}`}>
                    Name in the taxonomy
                  </label>
                  <input
                    id={`name-${proposal.id}`}
                    className="input"
                    value={names[proposal.id] ?? proposal.name}
                    onChange={(event) => setNames({ ...names, [proposal.id]: event.target.value })}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor={`note-${proposal.id}`}>
                    Note to the proposer (optional)
                  </label>
                  <input
                    id={`note-${proposal.id}`}
                    className="input"
                    value={notes[proposal.id] ?? ""}
                    onChange={(event) => setNotes({ ...notes, [proposal.id]: event.target.value })}
                  />
                </div>
              </div>
              <p className="row">
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => accept(proposal)}
                >
                  Accept into the draft
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => reject(proposal)}
                >
                  Reject
                </button>
              </p>
            </li>
          ))}
        </ul>
      )}

      <section className="stack" aria-labelledby="draft-version">
        <h2 id="draft-version">Draft version</h2>
        {versions.draft === null || versions.draft === undefined ? (
          <p className="muted">
            There is no draft. Accepting a proposal starts one from the live version
            {versions.live ? ` ${versions.live.version}` : ""}.
          </p>
        ) : (
          <>
            <p className="reading">
              Draft version {versions.draft.version} adds {added.length}{" "}
              {plural(added.length, "category", "categories")} to version {versions.live?.version}:{" "}
              {added.join("; ")}. Labelers keep using version {versions.live?.version} until you
              publish the draft.
            </p>
            {confirming === null && (
              <>
                <p>
                  <button
                    type="button"
                    className="button"
                    disabled={busy}
                    onClick={() => setConfirming("publish")}
                  >
                    Publish version {versions.draft.version}
                  </button>
                </p>
                <p>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => setConfirming("discard")}
                  >
                    Discard the draft
                  </button>
                </p>
              </>
            )}
            {confirming === "publish" && (
              <div className={`notice ${styles.confirm}`} role="group" aria-label="Confirm">
                <p>
                  <strong>Publish version {versions.draft.version}?</strong> It becomes the live
                  version, and new labels use it. A published version cannot be changed.
                </p>
                <p className="row">
                  <button type="button" className="button" disabled={busy} onClick={publish}>
                    Publish version {versions.draft.version} now
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setConfirming(null)}
                  >
                    Do not publish
                  </button>
                </p>
              </div>
            )}
            {confirming === "discard" && (
              <div className={`notice ${styles.confirm}`} role="group" aria-label="Confirm">
                <p>
                  <strong>Discard draft version {versions.draft.version}?</strong> The draft and the{" "}
                  {added.length} {plural(added.length, "category", "categories")} that it adds are
                  removed. The live version stays as it is.
                </p>
                <p className="row">
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={busy}
                    onClick={discard}
                  >
                    Discard the draft now
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setConfirming(null)}
                  >
                    Keep the draft
                  </button>
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
