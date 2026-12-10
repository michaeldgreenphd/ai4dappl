"use client";

import { useState } from "react";

import type { Schemas } from "@/api/client";

import { LabelPanel } from "./LabelPanel";
import styles from "./LabelingView.module.css";
import { Transcript } from "./Transcript";

type Props = {
  detail: Schemas["ConversationDetail"];
  taxonomy: Schemas["TaxonomyOut"];
};

const MAX_TURNS_PER_LABEL = 2;

/* The conversation on the left, the labels and the taxonomy on the right. */
export function LabelingView({ detail, taxonomy }: Props) {
  const [labels, setLabels] = useState(detail.labels);
  const [selected, setSelected] = useState<number[]>([]);

  function toggle(turnId: number) {
    setSelected((current) => {
      if (current.includes(turnId)) {
        return current.filter((id) => id !== turnId);
      }
      // A third choice replaces the older of the two.
      return [...current, turnId].slice(-MAX_TURNS_PER_LABEL);
    });
  }

  return (
    <div className={styles.split}>
      <section aria-label="Conversation">
        <Transcript
          turns={detail.conversation.turns}
          labels={labels}
          selected={selected}
          onToggle={toggle}
        />
      </section>
      <aside className={styles.side} aria-label="Labels">
        <LabelPanel
          taxonomy={taxonomy}
          conversationId={detail.conversation.id}
          turns={detail.conversation.turns}
          labels={labels}
          selected={selected}
          onAdded={(label) => {
            setLabels((current) => [...current, label]);
            setSelected([]);
          }}
          onRemoved={(labelId) =>
            setLabels((current) => current.filter((label) => label.id !== labelId))
          }
        />
      </aside>
    </div>
  );
}
