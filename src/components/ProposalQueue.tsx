"use client";

import { useState } from "react";

import { api, errorMessage, type Schemas } from "@/api/client";
import { DataSource } from "@/components/DataSource";
import { plural } from "@/lib/format";
import { useRefresh } from "@/lib/refresh";

import styles from "./ProposalQueue.module.css";

type Versions = Schemas["TaxonomyVersionsOut"];

/* A failed action: where its message is shown (with one proposal or with the
 * draft version), what did not happen, and the reason. */
type Failure = { at: number | "draft"; title: string; message: string };

const NO_REASON = "The backend gave no reason. Reload the page and try again.";
const UNREACHABLE = "The backend cannot be reached. Try again in a moment.";

/* The text that the admin wrote in a field, or null when the field is empty. */
function written(value: string | undefined): string | null {
  return (value ?? "").trim() || null;
}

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
  /* The two texts of a category, for a proposal that came without them. */
  const [practices, setPractices] = useState<Record<number, string>>({});
  const [examples, setExamples] = useState<Record<number, string>>({});
  const [error, setError] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  /* The action that waits for a second click, because it cannot be undone. */
  const [confirming, setConfirming] = useState<"publish" | "discard" | null>(null);

  async function act(at: Failure["at"], title: string, action: () => Promise<{ error?: unknown }>) {
    setError(null);
    setConfirming(null);
    setBusy(true);
    try {
      const result = await action();
      if (result.error !== undefined) {
        // The backend decides whether a proposal can be accepted, and its
        // message says what is missing.
        setError({ at, title, message: errorMessage(result.error, NO_REASON) });
        return;
      }
      refresh();
    } catch {
      setError({ at, title, message: UNREACHABLE });
    } finally {
      setBusy(false);
    }
  }

  const accept = (proposal: Schemas["ProposalAdmin"]) =>
    act(proposal.id, "Not accepted.", () =>
      api.POST("/api/v1/admin/proposals/{proposal_id}/accept", {
        params: { path: { proposal_id: proposal.id } },
        body: {
          name: (names[proposal.id] ?? proposal.name).trim() || null,
          // Without a text from the admin, the backend uses the text of the proposal.
          good_practice: written(practices[proposal.id]),
          example: written(examples[proposal.id]),
          note: notes[proposal.id] ?? "",
        },
      }),
    );
  const reject = (proposal: Schemas["ProposalAdmin"]) =>
    act(proposal.id, "Not rejected.", () =>
      api.POST("/api/v1/admin/proposals/{proposal_id}/reject", {
        params: { path: { proposal_id: proposal.id } },
        body: { note: notes[proposal.id] ?? "" },
      }),
    );
  const publish = () =>
    act("draft", "Not published.", () => api.POST("/api/v1/admin/taxonomy/draft/publish"));
  const discard = () =>
    act("draft", "Not discarded.", () => api.DELETE("/api/v1/admin/taxonomy/draft"));

  const added = addedCategories(versions);

  return (
    <div className="stack-loose">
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
              {(proposal.good_practice === "" || proposal.example === "") && (
                <div className={styles.texts}>
                  {proposal.good_practice === "" && (
                    <div className="field">
                      <label className="label" htmlFor={`practice-${proposal.id}`}>
                        Good practice: what a clinician does instead
                      </label>
                      <span className="hint" id={`practice-hint-${proposal.id}`}>
                        The proposal has no description of good practice, and a category needs one.
                        Write it here, or reject the proposal with a note that asks the proposer for
                        it.
                      </span>
                      <textarea
                        id={`practice-${proposal.id}`}
                        className="textarea"
                        rows={2}
                        aria-describedby={`practice-hint-${proposal.id}`}
                        value={practices[proposal.id] ?? ""}
                        onChange={(event) =>
                          setPractices({ ...practices, [proposal.id]: event.target.value })
                        }
                      />
                    </div>
                  )}
                  {proposal.example === "" && (
                    <div className="field">
                      <label className="label" htmlFor={`example-${proposal.id}`}>
                        Example
                      </label>
                      <span className="hint" id={`example-hint-${proposal.id}`}>
                        The proposal has no example, and a category needs one. Write a synthetic
                        example. Do not paste real patient text.
                      </span>
                      <textarea
                        id={`example-${proposal.id}`}
                        className="textarea"
                        rows={2}
                        aria-describedby={`example-hint-${proposal.id}`}
                        value={examples[proposal.id] ?? ""}
                        onChange={(event) =>
                          setExamples({ ...examples, [proposal.id]: event.target.value })
                        }
                      />
                    </div>
                  )}
                </div>
              )}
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
              {error?.at === proposal.id && (
                <p className={`notice notice-error ${styles.refusal}`} role="alert">
                  <span className="notice-title">{error.title}</span> {error.message}
                </p>
              )}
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
              <DataSource />
              Draft version {versions.draft.version} adds {added.length}{" "}
              {plural(added.length, "category", "categories")} to version {versions.live?.version}:{" "}
              {added.join("; ")}. Labelers keep using version {versions.live?.version} until you
              publish the draft.
            </p>
            {error?.at === "draft" && (
              <p className="notice notice-error" role="alert">
                <span className="notice-title">{error.title}</span> {error.message}
              </p>
            )}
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
                  <DataSource />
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
