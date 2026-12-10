import { useState } from "react";

/* A label points to at most two turns. */
const MAX_TURNS_PER_LABEL = 2;

/*
 * The turns that the next label will point to. A third choice replaces the
 * older of the two.
 */
export function useTurnSelection() {
  const [selected, setSelected] = useState<number[]>([]);

  function toggle(turnId: number) {
    setSelected((current) => {
      if (current.includes(turnId)) {
        return current.filter((id) => id !== turnId);
      }
      return [...current, turnId].slice(-MAX_TURNS_PER_LABEL);
    });
  }

  return { selected, toggle, clear: () => setSelected([]) };
}
