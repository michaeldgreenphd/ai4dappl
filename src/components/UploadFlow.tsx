"use client";

import Link from "next/link";
import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from "react";

import { api, errorMessage, type Schemas } from "@/api/client";
import { DEMO_MODE } from "@/lib/demo";
import { plural } from "@/lib/format";

import styles from "./UploadFlow.module.css";

type Format = "text" | "json" | "csv";
type Draft = Schemas["ConversationChecked"];
type Finding = Schemas["PhiFinding"];
type Resolution = Schemas["UploadIn"]["phi_resolution"];
type Problem = { message: string; target: string; action: string };

function DemoLine({ id }: { id?: string }) {
  return DEMO_MODE ? <span id={id} className={styles.demo}>Synthetic demo data</span> : null;
}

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
  const [error, setError] = useState<Problem | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const busy = pending !== null;
  const [saved, setSaved] = useState<Schemas["UploadOut"] | null>(null);
  const summary = useRef<HTMLDivElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const checked = conversations !== null && !edited;
  const redacted = resolution === "redacted";

  useEffect(() => {
    if (checked) previewHeading.current?.focus();
  }, [checked, redacted]);

  useEffect(() => {
    if (error) summary.current?.focus();
  }, [error]);

  // Permissions and any decision about a finding cover one preview only.
  function clearChoices() {
    setResolution("none");
    setAllowResearch(false);
    setAllowTraining(false);
    setError(null);
  }

  function discardPreview() {
    clearChoices();
    setConversations(null);
    setEdited(false);
    setEditing(null);
    setWarnings([]);
    setFindingsCount(0);
  }

  function changedPreview() {
    clearChoices();
    setEdited(true);
  }

  function showChecked(result: Schemas["ParseOut"]) {
    setConversations(result.conversations);
    setFindingsCount(result.findings_count);
    setEdited(false);
    setEditing(null);
  }

  async function run(action: () => Promise<void>, progress: string, failure: Problem) {
    setError(null);
    setPending(progress);
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      setPending(null);
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    discardPreview();
    setContent("");
    await run(async () => {
      const text = await file.text();
      const name = file.name.toLowerCase();
      setFormat(name.endsWith(".json") ? "json" : name.endsWith(".csv") ? "csv" : "text");
      setContent(text);
    }, "Reading the file.", {
      message: "The file could not be read. Choose another file or paste the transcript.",
      target: "transcript-file",
      action: "Choose a file",
    });
  }

  const preview = () =>
    run(async () => {
      const result = await api.POST("/api/v1/admin/uploads/parse", {
        body: { format, content },
      });
      if (result.data === undefined) {
        setError({
          message: errorMessage(result.error, "The transcript could not be read."),
          target: "transcript",
          action: "Check the transcript and format",
        });
        return;
      }
      setWarnings(result.data.warnings ?? []);
      clearChoices();
      showChecked(result.data);
    }, "Preparing the preview.", {
      message: "The preview service could not be reached. Try again.",
      target: "preview",
      action: "Return to Preview",
    });

  const check = (redact: boolean) =>
    run(async () => {
      if (conversations === null) {
        return;
      }
      const result = await api.POST("/api/v1/admin/uploads/check", {
        body: { conversations: toDrafts(conversations), redact },
      });
      if (result.data === undefined) {
        setError({
          message: errorMessage(result.error, "The check did not run."),
          target: "step-preview",
          action: "Review the edited text",
        });
        return;
      }
      clearChoices();
      showChecked(result.data);
      if (redact) {
        setResolution("redacted");
      }
    }, "Checking the preview.", {
      message: "The check could not reach the service. Try again.",
      target: "step-save",
      action: "Return to the check",
    });

  const save = () =>
    run(async () => {
      if (conversations === null || edited) {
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
        discardPreview();
        setContent("");
        setFormat("text");
        return;
      }
      if (result.response.status === 409 && result.error !== undefined && "code" in result.error) {
        // The PHI check blocked the save. Show what it found.
        showChecked({
          conversations: result.error.conversations,
          findings_count: result.error.findings_count,
          warnings: [],
        });
        setResolution("none");
        setError({
          message: errorMessage(result.error, "The upload was not saved."),
          target: "resolve",
          action: "Review the possible identifiers",
        });
        return;
      }
      const permission = result.response.status === 422 && !allowResearch;
      setError({
        message: errorMessage(result.error, "The upload was not saved."),
        target: permission ? "research" : "step-preview",
        action: permission ? "Check permission for research" : "Review the preview",
      });
    }, "Saving the preview.", {
      message: "The service did not confirm the save. Check the conversation list before retrying.",
      target: "step-preview",
      action: "Return to the preview",
    });

  function update(index: number, change: (draft: Draft) => Draft) {
    setConversations((current) =>
      current === null ? current : current.map((item, i) => (i === index ? change(item) : item)),
    );
    changedPreview();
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
          <DemoLine />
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
      {error && (
        <div ref={summary} className="notice notice-error" role="alert" tabIndex={-1}>
          <p>{error.message}</p>
          <a className="target" href={`#${error.target}`}>{error.action}</a>
        </div>
      )}
      <section className="stack" aria-labelledby="step-transcript">
        <h2 id="step-transcript">1. Paste or choose a transcript</h2>
        <p className="reading" id="privacy">
          Preview checks titles and messages for protected health information (PHI) before you save.
          The check matches patterns. It misses many names and can flag text that identifies no one.
        </p>
        <fieldset className="row" disabled={busy}>
          <legend className="label">Format</legend>
          {FORMATS.map((item) => (
            <label key={item.value} className="choice">
              <input
                type="radio"
                name="format"
                value={item.value}
                checked={format === item.value}
                onChange={() => {
                  discardPreview();
                  setFormat(item.value);
                }}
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
            {currentFormat.hint}{DEMO_MODE && " The demo reads pasted text and JSON only."}
          </span>
          {error?.target === "transcript" && (
            <span className={styles.problem} id="source-error">{error.message}</span>
          )}
          <textarea
            id="transcript"
            className={`textarea ${styles.source}`}
            rows={10}
            disabled={busy}
            aria-invalid={error?.target === "transcript"}
            aria-describedby={error?.target === "transcript"
              ? "privacy transcript-hint source-error" : "privacy transcript-hint"}
            spellCheck={false}
            value={content}
            onChange={(event) => {
              discardPreview();
              if (fileInput.current) fileInput.current.value = "";
              setContent(event.target.value);
            }}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="transcript-file">
            Or choose a file (.txt, .json or .csv)
          </label>
          <input
            ref={fileInput}
            disabled={busy}
            id="transcript-file"
            className={styles.file}
            type="file"
            accept=".txt,.json,.csv,text/plain,application/json,text/csv"
            onChange={chooseFile}
          />
        </div>
        {conversations === null ? (
          <div>
            <button
              type="button"
              id="preview"
              className="button"
              disabled={busy || content.trim() === ""}
              onClick={preview}
            >
              Preview
            </button>
          </div>
        ) : (
          <p className="hint">
            Edit the preview below. Changing the source, file or format clears the preview and its choices.
          </p>
        )}
      </section>

      {pending && <p role="status" className="muted">{pending}</p>}

      {conversations !== null && (
        <>
          <section className="stack" aria-labelledby="step-preview">
            <h2 id="step-preview" ref={previewHeading} tabIndex={-1}>
              2. Check the preview: {conversations.length}{" "}
              {plural(conversations.length, "conversation", "conversations")}
            </h2>
            <DemoLine />
            <p className="reading">
              {redacted && <strong>Redacted preview. </strong>}
              Read every title and message. Only this preview will be saved.
            </p>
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
                      disabled={busy}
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
                      disabled={busy}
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
                          <label htmlFor={`role-${key}`}>
                            Speaker of turn {turnIndex + 1}
                          </label>
                          <select
                            disabled={busy}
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
                            disabled={busy}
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
                          <div className="field">
                            <label htmlFor={`turn-${key}`}>Text of turn {turnIndex + 1}</label>
                            <textarea
                              id={`turn-${key}`}
                              className="textarea"
                              rows={4}
                              disabled={busy}
                              value={turn.text}
                              onChange={(event) =>
                                updateTurn(index, turnIndex, { text: event.target.value })
                              }
                            />
                          </div>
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
                    disabled={busy}
                    className={`button-plain ${styles.leaveOut}`}
                    onClick={() => {
                      setConversations(conversations.filter((_, i) => i !== index));
                      setEditing(null);
                      changedPreview();
                    }}
                  >
                    Leave conversation {index + 1} out
                  </button>
                )}
              </article>
            ))}
          </section>

          <section className="stack" aria-labelledby="step-save">
            <h2 id="step-save" tabIndex={-1}>3. Resolve the PHI check and save</h2>
            {edited ? (
              <div className="notice stack-tight">
                <p>The preview changed. Check it again before choosing permissions and saving.</p>
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => check(false)}
                >
                  Check again
                </button>
              </div>
            ) : findingsCount > 0 ? (
              <div className="notice notice-warning stack" id="resolve" tabIndex={-1}>
                <DemoLine />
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
                <fieldset className="stack-tight" disabled={busy}>
                  <legend className="label">Or confirm what the text is</legend>
                  <label className="choice">
                    <input
                      type="radio"
                      name="resolution"
                      checked={resolution === "confirmed_synthetic"}
                      onChange={() => {
                        setResolution("confirmed_synthetic");
                        if (error?.target === "resolve") setError(null);
                      }}
                    />
                    The text is synthetic. It does not describe a real person.
                  </label>
                  <label className="choice">
                    <input
                      type="radio"
                      name="resolution"
                      checked={resolution === "confirmed_deidentified"}
                      onChange={() => {
                        setResolution("confirmed_deidentified");
                        if (error?.target === "resolve") setError(null);
                      }}
                    />
                    The text is de-identified. What the check found does not identify a person.
                  </label>
                </fieldset>
              </div>
            ) : (
              <p className="notice">
                The PHI check found no matches{redacted ? " after redaction" : ""}.
                This does not establish that the text is de-identified.
              </p>
            )}

            <fieldset className="stack-tight" disabled={busy || edited}>
              <legend className="label">Permitted use</legend>
              {error?.target === "research" && (
                <span id="research-error" className={styles.problem}>{error.message}</span>
              )}
              <label className="choice">
                <input
                  type="checkbox"
                  id="research"
                  aria-describedby={error?.target === "research" ? "research-error" : undefined}
                  aria-invalid={error?.target === "research"}
                  checked={allowResearch}
                  onChange={(event) => {
                    setAllowResearch(event.target.checked);
                    if (!event.target.checked) setAllowTraining(false);
                    if (error?.target === "research") setError(null);
                  }}
                />
                These conversations may be used for research. Needed to save.
              </label>
              <label className="choice">
                <input
                  type="checkbox"
                  disabled={!allowResearch}
                  checked={allowTraining}
                  onChange={(event) => setAllowTraining(event.target.checked)}
                />
                They may also be included in datasets for training models. Optional.
              </label>
            </fieldset>

            <div>
              <DemoLine id="save-source" />
              <button
                type="button"
                className="button"
                aria-describedby={DEMO_MODE ? "save-source" : undefined}
                disabled={busy || edited}
                onClick={save}
              >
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
