"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";

import { api, type Schemas } from "@/api/client";

import styles from "./ProposeForm.module.css";
import { type Repair, useFormFeedback } from "./FormFeedback";

type Direction = { code: string; label: string; description: string };

const EMPTY_DIRECTIONS: Direction[] = [
  { code: "", label: "", description: "" },
  { code: "", label: "", description: "" },
];

/* A form for a category that the live taxonomy lacks. The proposal goes to the admins. */
export function ProposeForm({
  layers,
  conversationId,
}: {
  layers: { code: string; name: string }[];
  conversationId: number | null;
}) {
  const [layer, setLayer] = useState(layers[0]?.code ?? "A");
  const [name, setName] = useState("");
  const [definition, setDefinition] = useState("");
  const [goodPractice, setGoodPractice] = useState("");
  const [example, setExample] = useState("");
  const [rationale, setRationale] = useState("");
  const [twoSided, setTwoSided] = useState(false);
  const [directions, setDirections] = useState<Direction[]>(EMPTY_DIRECTIONS);
  const feedback = useFormFeedback();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Schemas["ProposalOut"] | null>(null);

  function setDirection(index: number, change: Partial<Direction>) {
    setDirections((current) =>
      current.map((item, i) => (i === index ? { ...item, ...change } : item)),
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/proposals", {
        body: {
          layer_code: layer,
          name,
          definition,
          good_practice: goodPractice,
          example,
          rationale,
          has_direction: twoSided,
          directions: twoSided ? directions : [],
          source_conversation_id: conversationId,
        },
      });
      if (result.data === undefined) {
        const fields: Record<string, Repair> = {
          layer_code: ["proposal-layer", "Check the layer."],
          name: ["proposal-name", "Check the name."],
          definition: ["proposal-definition", "Check the definition."],
          good_practice: ["proposal-practice", "Check the description of good practice."],
          example: ["proposal-example", "Check the synthetic example."],
          rationale: ["proposal-rationale", "Check why a new category is needed."],
        };
        if (twoSided) {
          directions.forEach((_, i) => {
            fields[`directions.${i}.code`] = [`direction-code-${i}`, `Check short code ${i + 1}.`];
            fields[`directions.${i}.label`] = [`direction-label-${i}`, `Check name ${i + 1}.`];
          });
        }
        feedback.refused(result, "The proposal was not sent. Try again.", fields, (message) => {
          if (twoSided && /different codes/i.test(message)) {
            return [["direction-code-0", "Give the directions different short codes."]];
          }
          return /no layer/i.test(message) ? [["proposal-layer", "Check the layer."]] : [];
        });
        return;
      }
      setSent(result.data);
    } catch {
      feedback.report("The proposal was not sent because the backend cannot be reached. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  if (sent !== null) {
    return (
      <div className="stack">
        <p className="notice notice-success" role="status">
          <span className="notice-title">Sent.</span> Your proposal &quot;
          {sent.name}&quot; was sent to the admins. The taxonomy does not change until they publish
          a new version.
        </p>
        <p className="row">
          {conversationId !== null && (
            <Link className="button" href={`/conversations/${conversationId}`}>
              Back to the conversation
            </Link>
          )}
          <Link className="button button-secondary" href="/taxonomy">
            See your proposals
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      {feedback.summary}
      <div className="field">
        <label className="label" htmlFor="proposal-layer">
          Layer
        </label>
        {feedback.note("proposal-layer")}
        <select
          id="proposal-layer"
          {...feedback.field("proposal-layer")}
          className="select"
          value={layer}
          onChange={(event) => setLayer(event.target.value)}
        >
          {layers.map((item) => (
            <option key={item.code} value={item.code}>
              {item.code}: {item.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label className="label" htmlFor="proposal-name">
          Name
        </label>
        {feedback.note("proposal-name")}
        <input
          id="proposal-name"
          {...feedback.field("proposal-name")}
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="proposal-definition">
          Definition: what counts as this failure
        </label>
        {feedback.note("proposal-definition")}
        <textarea
          id="proposal-definition"
          {...feedback.field("proposal-definition")}
          className="textarea"
          rows={3}
          value={definition}
          onChange={(event) => setDefinition(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="proposal-practice">
          Good practice: what a clinician does instead (optional)
        </label>
        {feedback.note("proposal-practice")}
        <textarea
          id="proposal-practice"
          {...feedback.field("proposal-practice")}
          className="textarea"
          rows={2}
          value={goodPractice}
          onChange={(event) => setGoodPractice(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="proposal-example">
          Example (optional)
        </label>
        <span className="hint" id="proposal-example-hint">
          Write a synthetic example. Do not paste real patient text.
        </span>
        {feedback.note("proposal-example")}
        <textarea
          id="proposal-example"
          {...feedback.field("proposal-example", "proposal-example-hint")}
          className="textarea"
          rows={2}
          value={example}
          onChange={(event) => setExample(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="proposal-rationale">
          Why the current categories do not cover it (optional)
        </label>
        {feedback.note("proposal-rationale")}
        <textarea
          id="proposal-rationale"
          {...feedback.field("proposal-rationale")}
          className="textarea"
          rows={2}
          value={rationale}
          onChange={(event) => setRationale(event.target.value)}
        />
      </div>
      <label className="choice">
        <input
          type="checkbox"
          checked={twoSided}
          disabled={busy}
          onChange={(event) => {
            feedback.clear();
            setTwoSided(event.target.checked);
          }}
        />
        This is a two-sided category: the failure can go in two directions, such as too much and too
        little.
      </label>
      {twoSided && (
        <fieldset className="stack-tight">
          <legend className="label">Directions</legend>
          <span className="hint">
            A code uses lowercase letters, digits and underscores, for example over and under.
          </span>
          {directions.map((direction, index) => (
            <div key={index} className={styles.direction}>
              <div className="field">
                <label className="label" htmlFor={`direction-code-${index}`}>
                  Short code {index + 1}
                </label>
                {feedback.note(`direction-code-${index}`)}
                <input
                  id={`direction-code-${index}`}
                  {...feedback.field(`direction-code-${index}`)}
                  className="input"
                  value={direction.code}
                  onChange={(event) => setDirection(index, { code: event.target.value })}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor={`direction-label-${index}`}>
                  Name {index + 1}
                </label>
                {feedback.note(`direction-label-${index}`)}
                <input
                  id={`direction-label-${index}`}
                  {...feedback.field(`direction-label-${index}`)}
                  className="input"
                  value={direction.label}
                  onChange={(event) => setDirection(index, { label: event.target.value })}
                />
              </div>
            </div>
          ))}
        </fieldset>
      )}
      <div>
        <button className="button" type="submit" disabled={busy}>
          Send the proposal
        </button>
      </div>
    </form>
  );
}
