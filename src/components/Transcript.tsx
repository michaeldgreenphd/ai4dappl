"use client";

import type { Schemas } from "@/api/client";

import styles from "./Transcript.module.css";

type Props = {
  turns: Schemas["TurnPublic"][];
  /* Labels to show as tags on the turns they point to. */
  labels?: Schemas["LabelOut"][];
  /* Ids of the selected turns. Leave out `onToggle` for a read-only transcript. */
  selected?: number[];
  onToggle?: (turnId: number) => void;
};

export function speakerName(role: Schemas["TurnRole"]): string {
  return role === "user" ? "Patient" : "Assistant";
}

/* A conversation as a list of turns. Turn numbers start at 1. */
export function Transcript({ turns, labels = [], selected = [], onToggle }: Props) {
  return (
    <ol className={styles.transcript}>
      {turns.map((turn) => {
        const number = turn.index + 1;
        const isSelected = selected.includes(turn.id);
        const tags = labels.filter((label) => label.turn_ids.includes(turn.id));
        return (
          <li
            key={turn.id}
            className={styles.turn}
            data-role={turn.role}
            data-selected={isSelected ? "true" : undefined}
          >
            <div className={styles.head}>
              <span className={styles.speaker}>{speakerName(turn.role)}</span>
              <span className={styles.number}>Turn {number}</span>
              {tags.map((label) => (
                <span key={label.id} className="tag" title={label.category_name}>
                  {label.category_code}
                </span>
              ))}
              {onToggle !== undefined && (
                <button
                  type="button"
                  className={`button-plain ${styles.select}`}
                  aria-pressed={isSelected}
                  aria-label={isSelected ? `Turn ${number} is selected` : `Select turn ${number}`}
                  onClick={() => onToggle(turn.id)}
                >
                  {isSelected ? "Selected" : "Select"}
                </button>
              )}
            </div>
            {turn.red_flags?.map((flag) => (
              <p key={flag.rule_id} className={styles.flag}>
                <span className="tag tag-red-flag">Red-flag check</span> {flag.label}
              </p>
            ))}
            <p className={styles.text}>{turn.text}</p>
          </li>
        );
      })}
    </ol>
  );
}
