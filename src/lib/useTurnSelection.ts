import { useRef, useState } from "react";

/* A label points to at most two turns. */
const MAX_TURNS_PER_LABEL = 2;

/*
 * The turns that the next label will point to. A third choice replaces the
 * older of the two.
 */
export function useTurnSelection() {
  const [selected, setSelected] = useState<number[]>([]);
  const categoryRef = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLButtonElement>(null);

  function toggle(turnId: number) {
    origin.current = null;
    setSelected((current) => {
      if (current.includes(turnId)) {
        return current.filter((id) => id !== turnId);
      }
      return [...current, turnId].slice(-MAX_TURNS_PER_LABEL);
    });
  }

  function chooseCategory(turnId: number, button: HTMLButtonElement) {
    if (!selected.includes(turnId)) toggle(turnId);
    origin.current = button;
    categoryRef.current?.focus();
  }

  /* Return to the turn only after the backend confirms this label. */
  function clear() {
    setSelected([]);
    origin.current?.focus();
    origin.current = null;
  }

  return { selected, toggle, clear, categoryRef, chooseCategory };
}
