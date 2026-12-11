"use client";

import { type FormEvent, useState } from "react";

import { api, errorMessage, type Schemas } from "@/api/client";
import { DEMO_MODE } from "@/lib/demo";
import { useRefresh } from "@/lib/refresh";

import styles from "./ConsentForm.module.css";

/*
 * The consent text and the two choices. The text comes from the backend, which
 * also enforces the consent: the chat routes refuse a user without it. This
 * form records the answer and reloads the page.
 *
 * mode "first": shown before the first message. The button stays off until
 * research use is ticked, because nothing else lets the chat start.
 * mode "change": shows the recorded choices so that the user can change them.
 */
export function ConsentForm({
  status,
  mode,
}: {
  status: Schemas["ConsentStatus"];
  mode: "first" | "change";
}) {
  const refresh = useRefresh();
  const document = status.document;
  const recorded = status.recorded;
  const sameVersion = recorded?.version === document.version;
  const [research, setResearch] = useState(
    mode === "change" && sameVersion ? (recorded?.allow_research_use ?? false) : false,
  );
  const [training, setTraining] = useState(
    mode === "change" && sameVersion ? (recorded?.allow_training_use ?? false) : false,
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/consent", {
        body: {
          version: document.version,
          allow_research_use: research,
          allow_training_use: research && training,
        },
      });
      if (result.data === undefined) {
        setError(errorMessage(result.error, "Your answer was not saved. Try again."));
        return;
      }
      if (mode === "first") {
        // The server page now finds the consent and shows the chat.
        refresh();
      } else {
        setSaved(true);
        refresh();
      }
    } catch {
      setError("Your answer was not saved because the backend cannot be reached.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <div className={styles.intro}>
        <p className="muted small">Study consent text version {document.version}</p>
        {DEMO_MODE && <p>Your choices here apply only to the demo.</p>}
        <p>{document.intro}</p>
      </div>
      {recorded !== null && recorded !== undefined && !sameVersion && (
        <p className="notice">
          The consent text has changed since you last agreed (version {recorded.version}). Please
          read version {document.version} and answer again.
        </p>
      )}
      <dl className={styles.sections}>
        {document.sections.map((section) => (
          <div key={section.heading}>
            <dt>{section.heading}</dt>
            <dd>{section.body}</dd>
          </div>
        ))}
      </dl>

      <fieldset
        className={styles.choices}
        disabled={busy}
        onChange={() => {
          setSaved(false);
          setError(null);
        }}
      >
        <legend className="label">What do you agree to?</legend>
        <label className="choice">
          <input
            type="checkbox"
            checked={research}
            onChange={(event) => {
              setResearch(event.target.checked);
              if (!event.target.checked) setTraining(false);
            }}
          />
          <span>{document.research_use_statement}</span>
        </label>
        <label className="choice">
          <input
            type="checkbox"
            checked={research && training}
            disabled={!research}
            onChange={(event) => setTraining(event.target.checked)}
          />
          <span>{document.training_use_statement}</span>
        </label>
      </fieldset>

      {mode === "change" && !research && (
        <p className="notice">
          Without permission for research, you cannot use the chat. Later exports will leave out
          your earlier conversations.
        </p>
      )}
      {error !== null && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="notice notice-success" role="status">
          Your choices were saved.
        </p>
      )}
      <div className="row">
        <button className="button" type="submit" disabled={busy || (mode === "first" && !research)}>
          {mode === "first" ? "Agree and start" : "Save my choices"}
        </button>
        {mode === "first" && !research && (
          <span className="muted">Research use is required to start. Training is optional.</span>
        )}
      </div>
    </form>
  );
}
