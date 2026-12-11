"use client";

import { type FormEvent, useState } from "react";

import { api } from "@/api/client";
import { useRefresh } from "@/lib/refresh";

import styles from "./SystemPromptForm.module.css";
import { useFormFeedback } from "./FormFeedback";

/*
 * Adds a system prompt version. The backend never edits a stored version: it
 * stores the text as the next version and uses it for new conversations.
 */
export function SystemPromptForm({ current }: { current: string }) {
  const refresh = useRefresh();
  const [text, setText] = useState(current);
  const [note, setNote] = useState("");
  const feedback = useFormFeedback();
  const [saved, setSaved] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const unchanged = text.trim() === current.trim();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
    setSaved(null);
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/admin/system-prompts", {
        body: { text, note },
      });
      if (result.data === undefined) {
        const prompt = ["prompt-text", "Check the text of the new version."] as const;
        feedback.refused(result, "The new version was not saved.", {
          text: prompt,
          note: ["prompt-note", "Check the reason for the change."],
        }, (message) => /write the system prompt/i.test(message) ? [prompt] : []);
        return;
      }
      setSaved(result.data.version);
      setNote("");
      refresh();
    } catch {
      feedback.report("The new version was not saved because the backend cannot be reached. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} onInvalid={feedback.invalid}>
      {feedback.summary}
      <div className="field">
        <label className="label" htmlFor="prompt-text">
          Text of the new version
        </label>
        <span className="hint" id="prompt-text-hint">
          The form starts with the text in use. Every model in the rotation receives the same text.
        </span>
        {feedback.note("prompt-text")}
        <textarea
          id="prompt-text"
          {...feedback.field("prompt-text", "prompt-text-hint")}
          className="textarea"
          rows={12}
          required
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="prompt-note">
          What changed and why
        </label>
        {feedback.note("prompt-note")}
        <input
          id="prompt-note"
          {...feedback.field("prompt-note")}
          className="input"
          required
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      {saved !== null && (
        <p className="notice notice-success" role="status">
          <span className="notice-title">Saved.</span> Version {saved} was saved. New conversations
          use it.
        </p>
      )}
      <div className="row">
        <button className="button" type="submit" disabled={busy || unchanged}>
          Save as a new version
        </button>
        {unchanged && <span className="muted">Change the text to save a new version.</span>}
      </div>
    </form>
  );
}
