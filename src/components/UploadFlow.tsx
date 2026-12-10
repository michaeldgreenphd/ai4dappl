"use client";

import Link from "next/link";
import { type ChangeEvent, type ReactNode, useState } from "react";

import { api, errorMessage, type Schemas } from "@/api/client";
import { plural } from "@/lib/format";

import styles from "./UploadFlow.module.css";

type Format = "text" | "json" | "csv";
type Draft = Schemas["ConversationChecked"];
type Finding = Schemas["PhiFinding"];
type Resolution = Schemas["UploadIn"]["phi_resolution"];

const FORMATS: { value: Format; label: string; hint: string }[] = [
  {
    value: "text",
    label: "Pasted text",
    hint: 'Start each turn with a speaker label such as "User:" or "Assistant:". A line of three dashes starts a new conversation.',
  },
  {
    value: "json",
    label: "JSON",
    hint: 'A list of messages with "role" and "content", a conversation with "messages", or a list of conversations.',
  },
  {
    value: "csv",
    label: "CSV",
    hint: "A header row with the columns role and text. The columns conversation_id, title and model are optional.",
  },
];

function toDrafts(conversations: Draft[]): Schemas["ConversationDraft"][] {
  return conversations.map((conversation) => ({
    title: conversation.title,
    source_model_label: conversation.source_model_label || null,
    turns: conversation.turns.map((turn) => ({
      role: turn.role,
      text: turn.text,
    })),
  }));
}

/* The text with each finding of the PHI check marked. */
function marked(text: string, findings: Finding[]): ReactNode[] {
  const parts: ReactNode[] = [];
  let position = 0;
  for (const finding of [...findings].sort((a, b) => a.start - b.start)) {
    if (finding.start < position) {
      continue;
    }
    parts.push(text.slice(position, finding.start));
    parts.push(
      <mark key={finding.start} className={styles.finding} title={finding.label}>
        {text.slice(finding.start, finding.end)}
        <span className="visually-hidden"> (possible identifier: {finding.label})</span>
      </mark>,
    );
    position = finding.end;
  }
  parts.push(text.slice(position));
  return parts;
}

function findingSummary(conversations: Draft[]): string {
  const counts = new Map<string, number>();
  for (const conversation of conversations) {
    const all = [
      ...(conversation.title_findings ?? []),
      ...conversation.turns.flatMap((turn) => turn.findings ?? []),
    ];
    for (const finding of all) {
      counts.set(finding.label, (counts.get(finding.label) ?? 0) + 1);
    }
  }
  return [...counts.entries()].map(([label, count]) => `${label}: ${count}`).join(". ");
}

/*
 * Upload in three steps: paste or choose a transcript, check the preview, save.
 * The backend parses the transcript and runs the PHI check. This component
 * shows the result and sends the uploader's choices back.
 */
export function UploadFlow() {
  const [format, setFormat] = useState<Format>("text");
  const [content, setContent] = useState("");
  const [conversations, setConversations] = useState<Draft[] | null>(null);
  const [findingsCount, setFindingsCount] = useState(0);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [edited, setEdited] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [resolution, setResolution] = useState<Resolution>("none");
  const [allowResearch, setAllowResearch] = useState(false);
  const [allowTraining, setAllowTraining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Schemas["UploadOut"] | null>(null);

  function showChecked(result: Schemas["ParseOut"]) {
    setConversations(result.conversations);
    setFindingsCount(result.findings_count);
    setEdited(false);
    setEditing(null);
  }

  async function run(action: () => Promise<void>, failure: string) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch {
      setError(`${failure} The backend cannot be reached.`);
    } finally {
      setBusy(false);
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    const name = file.name.toLowerCase();
    if (name.endsWith(".json")) {
      setFormat("json");
    } else if (name.endsWith(".csv")) {
      setFormat("csv");
    } else {
      setFormat("text");
    }
    setContent(await file.text());
  }

  const preview = () =>
    run(async () => {
      const result = await api.POST("/api/v1/admin/uploads/parse", {
        body: { format, content },
      });
      if (result.data === undefined) {
        setError(errorMessage(result.error, "The transcript could not be read."));
        return;
      }
      setWarnings(result.data.warnings ?? []);
      setResolution("none");
      setSaved(null);
      showChecked(result.data);
    }, "The transcript was not read.");

  const check = (redact: boolean) =>
    run(async () => {
      if (conversations === null) {
        return;
      }
      const result = await api.POST("/api/v1/admin/uploads/check", {
        body: { conversations: toDrafts(conversations), redact },
      });
      if (result.data === undefined) {
        setError(errorMessage(result.error, "The check did not run."));
        return;
      }
      showChecked(result.data);
      if (redact) {
        setResolution("redacted");
      }
    }, "The check did not run.");

  const save = () =>
    run(async () => {
      if (conversations === null) {
        return;
      }
      const result = await api.POST("/api/v1/admin/uploads", {
        body: {
          conversations: toDrafts(conversations),
          upload_format: format,
          phi_resolution: resolution,
          allow_research_use: allowResearch,
          allow_training_use: allowTraining,
        },
      });
      if (result.data !== undefined) {
        setSaved(result.data);
        setConversations(null);
        setContent("");
        return;
      }
      if (result.response.status === 409 && result.error !== undefined && "code" in result.error) {
        // The PHI check blocked the save. Show what it found.
        showChecked({
          conversations: result.error.conversations,
          findings_count: result.error.findings_count,
          warnings: [],
        });
      }
      setError(errorMessage(result.error, "The upload was not saved."));
    }, "The upload was not saved.");

  function update(index: number, change: (draft: Draft) => Draft) {
    setConversations((current) =>
      current === null ? current : current.map((item, i) => (i === index ? change(item) : item)),
    );
    setEdited(true);
  }

  function updateTurn(index: number, turnIndex: number, change: Partial<Draft["turns"][number]>) {
    update(index, (draft) => ({
      ...draft,
      turns: draft.turns.map((turn, i) =>
        i === turnIndex ? { ...turn, ...change, findings: [] } : turn,
      ),
    }));
  }

  if (saved !== null) {
    const count = saved.conversation_ids.length;
    return (
      <div className="stack">
        <p className="notice notice-success" role="status">
          <span className="notice-title">Saved.</span> {count}{" "}
          {plural(count, "conversation was", "conversations were")} added.
        </p>
        <p className="row">
          <Link className="button" href={`/conversations/${saved.conversation_ids[0]}`}>
            {count === 1 ? "Label it now" : "Label the first one"}
          </Link>
          <button type="button" className="button button-secondary" onClick={() => setSaved(null)}>
            Add more
          </button>
        </p>
      </div>
    );
  }

  const currentFormat = FORMATS.find((item) => item.value === format) ?? FORMATS[0]!;

  return (
    <div className="stack-loose">
      <section className="stack" aria-labelledby="step-transcript">
        <h2 id="step-transcript">1. Paste or choose a transcript</h2>
        <fieldset className="row">
          <legend className="label">Format</legend>
          {FORMATS.map((item) => (
            <label key={item.value} className="choice">
              <input
                type="radio"
                name="format"
                value={item.value}
                checked={format === item.value}
                onChange={() => setFormat(item.value)}
              />
              {item.label}
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label className="label" htmlFor="transcript">
            Transcript
          </label>
          <span className="hint" id="transcript-hint">
            {currentFormat.hint} Use synthetic or de-identified text only.
          </span>
          <textarea
            id="transcript"
            className={`textarea ${styles.source}`}
            rows={10}
            aria-describedby="transcript-hint"
            spellCheck={false}
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="transcript-file">
            Or choose a file (.txt, .json or .csv)
          </label>
          <input
            id="transcript-file"
            className={styles.file}
            type="file"
            accept=".txt,.json,.csv,text/plain,application/json,text/csv"
            onChange={chooseFile}
          />
        </div>
        <div>
          <button
            type="button"
            className={conversations === null ? "button" : "button button-secondary"}
            disabled={busy || content.trim() === ""}
            onClick={preview}
          >
            {conversations === null ? "Preview" : "Read the transcript again"}
          </button>
        </div>
      </section>

      {error !== null && conversations === null && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      {conversations !== null && (
        <>
          <section className="stack" aria-labelledby="step-preview">
            <h2 id="step-preview">
              2. Check the preview: {conversations.length}{" "}
              {plural(conversations.length, "conversation", "conversations")}
            </h2>
            {warnings.length > 0 && (
              <ul className="notice stack-tight">
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}
            {conversations.map((conversation, index) => (
              <article
                key={index}
                className={styles.conversation}
                aria-label={`Conversation ${index + 1}`}
              >
                <div className={styles.meta}>
                  <div className="field">
                    <label className="label" htmlFor={`title-${index}`}>
                      Title of conversation {index + 1}
                    </label>
                    <span className="hint" id={`title-hint-${index}`}>
                      Leave it empty to use the start of the first message.
                    </span>
                    <input
                      id={`title-${index}`}
                      className="input"
                      value={conversation.title}
                      aria-describedby={`title-hint-${index}`}
                      onChange={(event) =>
                        update(index, (draft) => ({
                          ...draft,
                          title: event.target.value,
                          title_findings: [],
                        }))
                      }
                    />
                    {(conversation.title_findings ?? []).length > 0 && (
                      <span className={styles.titleFinding}>
                        The PHI check found something in this title:{" "}
                        {(conversation.title_findings ?? []).map((f) => f.text).join(", ")}
                      </span>
                    )}
                  </div>
                  <div className="field">
                    <label className="label" htmlFor={`model-${index}`}>
                      Chatbot named by the source (optional)
                    </label>
                    <span className="hint" id={`model-hint-${index}`}>
                      Only admins see this. Labelers and reviewers do not.
                    </span>
                    <input
                      id={`model-${index}`}
                      className="input"
                      value={conversation.source_model_label ?? ""}
                      aria-describedby={`model-hint-${index}`}
                      onChange={(event) =>
                        update(index, (draft) => ({
                          ...draft,
                          source_model_label: event.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
                <ol className={styles.turns}>
                  {conversation.turns.map((turn, turnIndex) => {
                    const key = `${index}-${turnIndex}`;
                    return (
                      <li key={key} className={styles.turn} data-role={turn.role}>
                        <div className={styles.turnHead}>
                          <label className="visually-hidden" htmlFor={`role-${key}`}>
                            Speaker of turn {turnIndex + 1}
                          </label>
                          <select
                            id={`role-${key}`}
                            className={`select ${styles.role}`}
                            value={turn.role}
                            onChange={(event) =>
                              updateTurn(index, turnIndex, {
                                role: event.target.value as Schemas["TurnRole"],
                              })
                            }
                          >
                            <option value="user">Patient</option>
                            <option value="assistant">Assistant</option>
                          </select>
                          <button
                            type="button"
                            className={`button-plain ${styles.edit}`}
                            aria-label={
                              editing === key
                                ? `Finish editing turn ${turnIndex + 1}`
                                : `Edit the text of turn ${turnIndex + 1}`
                            }
                            onClick={() => setEditing(editing === key ? null : key)}
                          >
                            {editing === key ? "Done" : "Edit"}
                          </button>
                        </div>
                        {editing === key ? (
                          <textarea
                            className="textarea"
                            rows={4}
                            aria-label={`Text of turn ${turnIndex + 1}`}
                            value={turn.text}
                            onChange={(event) =>
                              updateTurn(index, turnIndex, {
                                text: event.target.value,
                              })
                            }
                          />
                        ) : (
                          <p className={styles.text}>{marked(turn.text, turn.findings ?? [])}</p>
                        )}
                      </li>
                    );
                  })}
                </ol>
                {conversations.length > 1 && (
                  <button
                    type="button"
                    className={`button-plain ${styles.leaveOut}`}
                    onClick={() => {
                      setConversations(conversations.filter((_, i) => i !== index));
                      setEdited(true);
                    }}
                  >
                    Leave conversation {index + 1} out
                  </button>
                )}
              </article>
            ))}
          </section>

          <section className="stack" aria-labelledby="step-save">
            <h2 id="step-save">3. Resolve the PHI check and save</h2>
            {edited ? (
              <div className="notice stack-tight">
                <p>You changed the text since the last PHI check.</p>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => check(false)}
                >
                  Check again
                </button>
              </div>
            ) : findingsCount > 0 ? (
              <div className="notice notice-warning stack">
                <p>
                  <strong>
                    The PHI check found {findingsCount} possible{" "}
                    {plural(findingsCount, "identifier", "identifiers")}.
                  </strong>{" "}
                  {findingSummary(conversations)}. They are marked in the preview. The upload cannot
                  be saved until you redact them or confirm one of the statements below.
                </p>
                <div>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => check(true)}
                  >
                    Redact all {findingsCount}
                  </button>
                </div>
                <fieldset className="stack-tight">
                  <legend className="label">Or confirm what the text is</legend>
                  <label className="choice">
                    <input
                      type="radio"
                      name="resolution"
                      checked={resolution === "confirmed_synthetic"}
                      onChange={() => setResolution("confirmed_synthetic")}
                    />
                    The text is synthetic. It does not describe a real person.
                  </label>
                  <label className="choice">
                    <input
                      type="radio"
                      name="resolution"
                      checked={resolution === "confirmed_deidentified"}
                      onChange={() => setResolution("confirmed_deidentified")}
                    />
                    The text is de-identified. What the check found does not identify a person.
                  </label>
                </fieldset>
              </div>
            ) : (
              <p className="notice">
                The PHI check found nothing
                {resolution === "redacted" ? " after the redaction" : ""}. The check matches
                patterns and misses many names, so read the text yourself before you save.
              </p>
            )}

            <fieldset className="stack-tight">
              <legend className="label">Permitted use</legend>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={allowResearch}
                  onChange={(event) => setAllowResearch(event.target.checked)}
                />
                These conversations may be used for research. Needed to save.
              </label>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={allowTraining}
                  onChange={(event) => setAllowTraining(event.target.checked)}
                />
                They may also be included in datasets for training models.
              </label>
            </fieldset>

            {error !== null && (
              <p className="notice notice-error" role="alert">
                {error}
              </p>
            )}
            <div>
              <button type="button" className="button" disabled={busy} onClick={save}>
                Save {conversations.length}{" "}
                {plural(conversations.length, "conversation", "conversations")}
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
