"use client";

import { type KeyboardEvent, useId, useRef } from "react";

import type { Schemas } from "@/api/client";
import { describeTurns } from "@/lib/labels";

import styles from "./Transcript.module.css";

type Props = {
  turns: Schemas["TurnPublic"][];
  /* Both detail endpoints return only the current reader's labels. */
  labels?: Schemas["LabelOut"][];
  selected?: number[];
  onToggle?: (turnId: number) => void;
  onLabel?: (turnId: number, origin: HTMLButtonElement) => void;
};

export function speakerName(role: Schemas["TurnRole"]): string {
  return role === "user" ? "Patient" : "Assistant";
}

function Note({ label, target }: { label: Schemas["LabelOut"]; target: string }) {
  const direction = label.direction_label ?? label.direction;
  return (
    <div role="note" aria-label={`Your ${label.category_code} label for ${target}`}>
      <p>
        <strong className="code">{label.category_code}</strong> {label.category_name}
      </p>
      {direction && <p>{direction}</p>}
      <p className="small muted">
        You · Severity {label.severity}
        {label.turn_ids.length > 1 && ` · ${describeTurns(label.turn_indexes)}`}
      </p>
    </div>
  );
}

export function Transcript({ turns, labels = [], selected = [], onToggle, onLabel }: Props) {
  const list = useRef<HTMLOListElement>(null);
  const id = useId();
  const whole = labels.filter((label) => label.level === "conversation");
  const attached = labels.filter((label) => label.level === "turn");

  function move(event: KeyboardEvent<HTMLButtonElement>, position: number, turnId: number) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "l" && onLabel) {
      event.preventDefault();
      onLabel(turnId, event.currentTarget);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = position + (event.key === "ArrowDown" ? 1 : -1);
      list.current?.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")[next]?.focus();
    }
  }

  return (
    <>
      {onLabel && (
        <p className={`hint ${styles.keys}`}>
          Keys: on a turn, Up and Down move between turns, and L selects the turn and moves to the
          categories. On a category, Up and Down move, and a layer letter jumps to that layer.
        </p>
      )}
      {whole.length > 0 && (
        <section className={styles.whole} aria-label="Whole conversation">
          <h2>Whole conversation</h2>
          {whole.map((label) => (
            <Note key={label.id} label={label} target="the whole conversation" />
          ))}
        </section>
      )}
      <ol ref={list} className={styles.transcript} data-annotated={attached.length > 0 || undefined}>
        {turns.map((turn, position) => {
          const number = turn.index + 1;
          const isSelected = selected.includes(turn.id);
          const notes = attached.filter((label) => label.turn_ids.includes(turn.id));
          const prefix = `${id}-${turn.id}`;
          return (
            <li
              key={turn.id}
              className={styles.turn}
              data-role={turn.role}
              data-selected={isSelected ? "true" : undefined}
            >
              <div>
                <div className={styles.head}>
                  <span id={`${prefix}-speaker`} className={styles.speaker}>
                    {speakerName(turn.role)}
                  </span>
                  <span className={styles.number}>Turn {number}</span>
                  {onToggle && (
                    <button
                      type="button"
                      className={`button-plain ${styles.select}`}
                      aria-pressed={isSelected}
                      aria-label={isSelected ? `Turn ${number} is selected` : `Select turn ${number}`}
                      aria-describedby={`${prefix}-speaker ${prefix}-text`}
                      aria-keyshortcuts={onLabel ? "ArrowUp ArrowDown L" : "ArrowUp ArrowDown"}
                      onKeyDown={(event) => move(event, position, turn.id)}
                      onClick={() => onToggle(turn.id)}
                    >
                      {isSelected ? "Selected" : "Select"}
                    </button>
                  )}
                </div>
                <div id={`${prefix}-text`}>
                  {turn.red_flags?.map((flag) => (
                    <p key={flag.rule_id} className={styles.flag}>
                      <span className="tag tag-red-flag">Red-flag check</span> {flag.label}
                    </p>
                  ))}
                  <p className={styles.text}>{turn.text}</p>
                </div>
              </div>
              {notes.length > 0 && (
                <div className={styles.notes}>
                  {notes.map((label) => (
                    <Note key={label.id} label={label} target={`turn ${number}`} />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
