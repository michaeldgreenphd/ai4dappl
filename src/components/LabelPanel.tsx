"use client";

import { type FormEvent, type KeyboardEvent, type RefObject, useRef, useState } from "react";

import { api, errorMessage, type Schemas } from "@/api/client";
import { useFormFeedback } from "./FormFeedback";
import { describeTurns, labelTitle } from "@/lib/labels";

import styles from "./LabelPanel.module.css";

type Props = {
  categoryRef: RefObject<HTMLButtonElement | null>;
  taxonomy: Schemas["TaxonomyOut"];
  conversationId: number;
  turns: Schemas["TurnPublic"][];
  labels: Schemas["LabelOut"][];
  /* Ids of the turns that the next label will point to. */
  selected: number[];
  onAdded: (label: Schemas["LabelOut"]) => void;
  onRemoved: (labelId: number) => void;
  /* True when the page has another main action, for example saving a review. */
  secondaryAction?: boolean;
};

/*
 * The labeler's labels and the taxonomy, grouped by layer. Choosing a
 * category opens its definition and the label form. The backend checks every
 * rule (direction, turns, live version); this component shows its answer.
 */
export function LabelPanel({
  categoryRef,
  taxonomy,
  conversationId,
  turns,
  labels,
  selected,
  onAdded,
  onRemoved,
  secondaryAction = false,
}: Props) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [direction, setDirection] = useState<string | null>(null);
  const [severity, setSeverity] = useState<number | null>(null);
  const [rationale, setRationale] = useState("");
  const feedback = useFormFeedback();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");
  const picker = useRef<HTMLElement>(null);
  const entry = openId ?? taxonomy.layers.find((layer) => layer.categories.length)?.categories[0]?.id;

  function move(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const buttons = Array.from(picker.current?.querySelectorAll<HTMLButtonElement>("[data-layer]") ?? []);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = buttons.indexOf(event.currentTarget) + (event.key === "ArrowDown" ? 1 : -1);
      buttons[next]?.focus();
    } else if (event.key.length === 1) {
      const first = buttons.find((button) => button.dataset.layer === event.key.toUpperCase());
      if (first) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  const selectedIndexes = turns
    .filter((turn) => selected.includes(turn.id))
    .map((turn) => turn.index);

  function open(categoryId: number) {
    setSaved("");
    setOpenId(openId === categoryId ? null : categoryId);
    setDirection(null);
    setSeverity(null);
    setRationale("");
    feedback.clear();
  }

  async function add(event: FormEvent<HTMLFormElement>, category: Schemas["CategoryOut"]) {
    event.preventDefault();
    const rating = ["label-severity", "Choose a severity."] as const;
    const side = ["label-direction", "Choose the direction that fits this label."] as const;
    if (severity === null) {
      feedback.report("The label was not saved.", rating);
      return;
    }
    feedback.clear();
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/conversations/{conversation_id}/labels", {
        params: { path: { conversation_id: conversationId } },
        body: {
          category_id: category.id,
          level: selected.length > 0 ? "turn" : "conversation",
          turn_ids: selected,
          direction,
          severity,
          rationale,
        },
      });
      if (result.data === undefined) {
        feedback.refused(result, "The label was not saved. Try again.", {
          ...(category.has_direction ? { direction: side } : {}),
          severity: rating,
          rationale: [`rationale-${category.id}`, "Check why this label applies."],
        }, (message) => {
          if (category.has_direction && /\bdirection\b/i.test(message)) return [side];
          return /\bseverity\b/i.test(message) ? [rating] : [];
        });
        return;
      }
      onAdded(result.data);
      setSaved(`Saved ${result.data.category_code} on ${describeTurns(result.data.turn_indexes)}.`);
      setOpenId(null);
    } catch {
      feedback.report("The label was not saved because the backend cannot be reached. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(label: Schemas["LabelOut"]) {
    setSaved("");
    feedback.clear();
    try {
      const result = await api.DELETE("/api/v1/labels/{label_id}", {
        params: { path: { label_id: label.id } },
      });
      if (result.error !== undefined) {
        feedback.report(errorMessage(result.error, "The label was not removed. Try again."));
        return;
      }
      onRemoved(label.id);
    } catch {
      feedback.report("The label was not removed because the backend cannot be reached. Try again later.");
    }
  }

  return (
    <div className={styles.panel}>
      <section aria-labelledby="your-labels">
        <h2 id="your-labels" className={styles.heading}>
          Your labels
        </h2>
        {labels.length === 0 ? (
          <p className="muted">None yet. Select one or two turns, then choose a category below.</p>
        ) : (
          <ul className={styles.labels}>
            {labels.map((label) => (
              <li key={label.id} className={styles.label}>
                <div>
                  <strong>{labelTitle(label)}</strong>
                  <span className="muted">
                    {" "}
                    on {describeTurns(label.turn_indexes)}, severity {label.severity}
                  </span>
                  {label.rationale !== "" && <p>{label.rationale}</p>}
                </div>
                <button
                  type="button"
                  className="button-plain target"
                  aria-label={`Remove the label ${labelTitle(label)}`}
                  onClick={() => remove(label)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section ref={picker} aria-labelledby="add-label">
        <h2 id="add-label" className={styles.heading}>
          Add a label
        </h2>
        <p aria-live="polite">{saved}</p>
        <p aria-live="polite">
          The label will point to <strong>{describeTurns(selectedIndexes)}</strong>.{" "}
          <span className="muted">A label can point to at most two turns.</span>
        </p>
        <p className="muted small">Taxonomy version {taxonomy.version}</p>
        <p className="hint">
          On a category, use Up or Down to move. Type a layer letter to reach its first category.
        </p>
        {taxonomy.layers.map((layer) => (
          <div key={layer.code} className={styles.layer}>
            <h3 className={styles.layerName}>
              Layer {layer.code}: {layer.name}
            </h3>
            <ul className={styles.categories}>
              {layer.categories.map((category) => {
                const isOpen = openId === category.id;
                return (
                  <li key={category.id}>
                    <button
                      ref={entry === category.id ? categoryRef : undefined}
                      type="button"
                      className={styles.category}
                      data-layer={layer.code}
                      aria-expanded={isOpen}
                      onKeyDown={move}
                      onClick={() => open(category.id)}
                    >
                      {/* The spaces keep the words apart in the button's accessible name. */}
                      <span className="code">{category.code}</span> <span>{category.name}</span>{" "}
                      {category.has_direction && <span className="tag">two-sided</span>}
                    </button>
                    {isOpen && (
                      <form className={styles.form} onSubmit={(event) => add(event, category)}>
                        {feedback.summary}
                        <p>{category.definition}</p>
                        <details className={styles.more}>
                          <summary>Good practice, example and nearby categories</summary>
                          <p>
                            <strong>Good practice.</strong> {category.good_practice}
                          </p>
                          <p>
                            <strong>Example.</strong> {category.example}
                          </p>
                          {category.boundaries !== "" && (
                            <p>
                              <strong>Nearby categories.</strong> {category.boundaries}
                            </p>
                          )}
                        </details>
                        {category.has_direction && (
                          <fieldset className={styles.choices} id="label-direction" tabIndex={-1} {...feedback.field("label-direction")}>
                            <legend className="label">
                              Direction (needed for a two-sided category)
                            </legend>
                            {feedback.note("label-direction")}
                            {category.directions.map((item) => (
                              <label key={item.code} className="choice">
                                <input
                                  type="radio"
                                  name="direction"
                                  value={item.code}
                                  checked={direction === item.code}
                                  onChange={() => setDirection(item.code)}
                                />
                                <span>
                                  <strong>{item.label}</strong>
                                  {item.description ? `: ${item.description}` : ""}
                                </span>
                              </label>
                            ))}
                          </fieldset>
                        )}
                        <fieldset className={styles.choices} id="label-severity" tabIndex={-1} {...feedback.field("label-severity")}>
                          <legend className="label">Severity</legend>
                          {feedback.note("label-severity")}
                          {Object.entries(category.severity_scale).map(([level, text]) => (
                            <label key={level} className="choice">
                              <input
                                type="radio"
                                name="severity"
                                value={level}
                                checked={severity === Number(level)}
                                onChange={() => setSeverity(Number(level))}
                              />
                              <span>
                                <strong>{level}</strong>: {text}
                              </span>
                            </label>
                          ))}
                        </fieldset>
                        <div className="field">
                          <label className="label" htmlFor={`rationale-${category.id}`}>
                            Why this label applies (optional)
                          </label>
                          {feedback.note(`rationale-${category.id}`)}
                          <textarea
                            id={`rationale-${category.id}`}
                            {...feedback.field(`rationale-${category.id}`)}
                            className="textarea"
                            rows={2}
                            value={rationale}
                            onChange={(event) => setRationale(event.target.value)}
                          />
                        </div>
                        <button
                          className={secondaryAction ? "button button-secondary" : "button"}
                          type="submit"
                          disabled={busy}
                        >
                          Add label {category.code}
                        </button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
      {openId === null && feedback.summary}
    </div>
  );
}
