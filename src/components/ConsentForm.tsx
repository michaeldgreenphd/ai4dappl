"use client";

import { type FormEvent, useState } from "react";

import { api, type Schemas } from "@/api/client";
import { DEMO_MODE } from "@/lib/demo";
import { useRefresh } from "@/lib/refresh";

import styles from "./ConsentForm.module.css";
import { useFormFeedback } from "./FormFeedback";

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
  const feedback = useFormFeedback();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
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
        const version = ["consent-text", "Reload the page to read the current consent text."] as const;
        feedback.refused(result, "Your answer was not saved. Try again.", {
          version,
          allow_research_use: ["consent-choices", "Review your research choice."],
          allow_training_use: ["consent-choices", "Review your training choice."],
        }, (_, status) => status === 409 ? [version] : []);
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
      feedback.report("Your answer was not saved because the backend cannot be reached. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      {feedback.summary}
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
      {feedback.note("consent-text")}
      <dl className={styles.sections} id="consent-text" tabIndex={-1} aria-describedby={feedback.field("consent-text")["aria-describedby"]}>
        {document.sections.map((section) => (
          <div key={section.heading}>
            <dt>{section.heading}</dt>
            <dd>{section.body}</dd>
          </div>
        ))}
      </dl>

      <fieldset
        className={styles.choices}
        id="consent-choices"
        tabIndex={-1}
        disabled={busy}
        onChange={() => {
          setSaved(false);
          feedback.clear();
        }}
        {...feedback.field("consent-choices")}
      >
        <legend className="label">What do you agree to?</legend>
        {feedback.note("consent-choices")}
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
