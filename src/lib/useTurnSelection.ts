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

  /*
   * The label form calls this when it hands a label to the backend. The
   * keyboard returns to the turn at once, so that keys typed while the backend
   * answers go to the turn and not to a control that is about to disappear.
   */
  function clear() {
    setSelected([]);
    origin.current?.focus();
    origin.current = null;
  }

  /* The backend refused a label: select its turns again for the form that reopens. */
  function restore(turnIds: number[]) {
    origin.current = null;
    setSelected(turnIds.slice(-MAX_TURNS_PER_LABEL));
  }

  return { selected, toggle, clear, restore, categoryRef, chooseCategory };
}
