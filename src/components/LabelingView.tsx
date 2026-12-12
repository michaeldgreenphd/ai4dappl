"use client";

import { useState } from "react";

import type { Schemas } from "@/api/client";
import { useTurnSelection } from "@/lib/useTurnSelection";

import { EvidencePane } from "./EvidencePane";
import { LabelPanel } from "./LabelPanel";
import styles from "./LabelingView.module.css";
import { Transcript } from "./Transcript";

type Props = {
  detail: Schemas["ConversationDetail"];
  taxonomy: Schemas["TaxonomyOut"];
};

/* The conversation on the left, the labels and the taxonomy on the right. */
export function LabelingView({ detail, taxonomy }: Props) {
  const [labels, setLabels] = useState(detail.labels);
  const { selected, toggle, clear, restore, categoryRef, chooseCategory } = useTurnSelection();

  return (
    <div className={styles.split}>
      <EvidencePane>
        <Transcript
          turns={detail.conversation.turns}
          labels={labels}
          selected={selected}
          onToggle={toggle}
          onLabel={chooseCategory}
        />
      </EvidencePane>
      <aside className={styles.side} aria-label="Labels">
        <LabelPanel
          categoryRef={categoryRef}
          taxonomy={taxonomy}
          conversationId={detail.conversation.id}
          turns={detail.conversation.turns}
          labels={labels}
          selected={selected}
          onSent={clear}
          onRefused={restore}
          onAdded={(label) => setLabels((current) => [...current, label])}
          onRemoved={(labelId) =>
            setLabels((current) => current.filter((label) => label.id !== labelId))
          }
        />
      </aside>
    </div>
  );
}
