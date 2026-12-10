"use client";

import { type FormEvent, useState } from "react";

import { api, errorMessage } from "@/api/client";
import { useRefresh } from "@/lib/refresh";

import styles from "./SystemPromptForm.module.css";

/*
 * Adds a system prompt version. The backend never edits a stored version: it
 * stores the text as the next version and uses it for new conversations.
 */
export function SystemPromptForm({ current }: { current: string }) {
  const refresh = useRefresh();
  const [text, setText] = useState(current);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const unchanged = text.trim() === current.trim();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(null);
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/admin/system-prompts", {
        body: { text, note },
      });
      if (result.data === undefined) {
        setError(errorMessage(result.error, "The new version was not saved."));
        return;
      }
      setSaved(result.data.version);
      setNote("");
      refresh();
    } catch {
      setError("The new version was not saved because the backend cannot be reached.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <div className="field">
        <label className="label" htmlFor="prompt-text">
          Text of the new version
        </label>
        <span className="hint" id="prompt-text-hint">
          The form starts with the text in use. Every model in the rotation receives the same text.
        </span>
        <textarea
          id="prompt-text"
          className="textarea"
          rows={12}
          required
          aria-describedby="prompt-text-hint"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="prompt-note">
          What changed and why
        </label>
        <input
          id="prompt-note"
          className="input"
          required
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      {error !== null && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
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
