"use client";

import { type FormEvent, useState } from "react";

import { api, type Schemas } from "@/api/client";
import { DataSource } from "@/components/DataSource";
import { DEMO_MODE } from "@/lib/demo";
import { useFormFeedback } from "./FormFeedback";
import { plural } from "@/lib/format";
import { useRefresh } from "@/lib/refresh";

import { ExportDownloadLink } from "./ExportDownloadLink";
import styles from "./ExportForm.module.css";

type Kind = Schemas["ExportKind"];
type Source = Schemas["ConversationSource"];

const KINDS: { value: Kind; label: string; hint: string }[] = [
  {
    value: "research",
    label: "Research export",
    hint: "Every conversation whose consent allows research use.",
  },
  {
    value: "training",
    label: "Training export",
    hint: "Only conversations whose consent also allows use for training AI models.",
  },
];
const SOURCES: { value: Source; label: string }[] = [
  { value: "uploaded", label: "Uploaded conversations" },
  { value: "live_chat", label: "Live chats that have ended" },
];

/*
 * Creates an export. The backend decides which conversations the consent
 * rules allow; this form only sends the kind and the filters.
 */
export function ExportForm() {
  const refresh = useRefresh();
  const [kind, setKind] = useState<Kind>("research");
  const [sources, setSources] = useState<Source[]>(["uploaded", "live_chat"]);
  const [reviewedOnly, setReviewedOnly] = useState(false);
  const [includeSeed, setIncludeSeed] = useState(false);
  const feedback = useFormFeedback();
  const [created, setCreated] = useState<Schemas["ExportJobOut"] | null>(null);
  const selected = SOURCES.filter((item) => sources.includes(item.value));
  const [busy, setBusy] = useState(false);

  function toggleSource(source: Source) {
    setSources((current) =>
      current.includes(source) ? current.filter((item) => item !== source) : [...current, source],
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
    setCreated(null);
    const source = ["export-sources", "Choose at least one kind of conversation."] as const;
    if (sources.length === 0) {
      feedback.report("The export was not created.", source);
      return;
    }
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/admin/exports", {
        body: {
          kind,
          sources,
          reviewed_only: reviewedOnly,
          include_seed: includeSeed,
        },
      });
      if (result.data === undefined) {
        feedback.refused(result, "The export was not created.", { sources: source });
        return;
      }
      if (result.data.status !== "completed") {
        feedback.report(result.data.error ?? "The export was not created.");
        refresh();
        return;
      }
      setCreated(result.data);
      refresh();
    } catch {
      feedback.report("The export was not created because the backend cannot be reached. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      {feedback.summary}
      <fieldset className={styles.group}>
        <legend className="label">Kind of export</legend>
        {KINDS.map((item) => (
          <label key={item.value} className="choice">
            <input
              type="radio"
              name="kind"
              id={`purpose-${item.value}`}
              value={item.value}
              checked={kind === item.value}
              onChange={() => setKind(item.value)}
            />
            <span>
              {item.label}
              <span className={`hint ${styles.hint}`}>{item.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className={styles.group} id="export-sources" tabIndex={-1} {...feedback.field("export-sources")}>
        <legend className="label">Conversations</legend>
        {feedback.note("export-sources")}
        {SOURCES.map((item) => (
          <label key={item.value} className="choice">
            <input
              type="checkbox"
              checked={sources.includes(item.value)}
              onChange={() => toggleSource(item.value)}
            />
            <span>{item.label}</span>
          </label>
        ))}
        <label className="choice">
          <input
            type="checkbox"
            checked={reviewedOnly}
            onChange={(event) => setReviewedOnly(event.target.checked)}
          />
          <span>Only conversations with at least one review</span>
        </label>
        {!DEMO_MODE && (
          <label className="choice">
            <input
              type="checkbox"
              checked={includeSeed}
              onChange={(event) => setIncludeSeed(event.target.checked)}
            />
            <span>Include the synthetic seed conversations</span>
          </label>
        )}
      </fieldset>
      <section aria-labelledby="check-export" className={styles.summary}>
        <h2 id="check-export">Check the export</h2>
        <p>
          {kind === "research" ? "Research permission" : "Research and training permission"}
          {" · "}{reviewedOnly ? "Reviewed only" : "With or without reviews"}
          {!DEMO_MODE && (includeSeed ? " · Include seed records" : " · Exclude seed records")}
        </p>
        <p>{selected.map((item) => item.label).join(" and ") || "No source selected"}</p>
        <p>
          Each JSON line contains a conversation and its consent, model, turns, labels and reviews.
          Labels include the taxonomy version, layer, code, direction and severity. The file can
          identify models and contains the stored text. Keep it away from blinded reviewers.
        </p>
        <a href={`#purpose-${kind}`} className={styles.change}>Change export choices</a>
      </section>
      {created !== null && (
        <p className="notice notice-success" role="status">
          <DataSource source="export" />
          <span className="notice-title">Created.</span> Export {created.id} was created with{" "}
          {created.record_count} {plural(created.record_count, "conversation", "conversations")}.{" "}
          {created.record_count > 0 && (
            <ExportDownloadLink jobId={created.id}>Download export {created.id}</ExportDownloadLink>
          )}
        </p>
      )}
      <div className="row">
        <button className="button" type="submit" disabled={busy}>
          Create the export
        </button>
      </div>
    </form>
  );
}
