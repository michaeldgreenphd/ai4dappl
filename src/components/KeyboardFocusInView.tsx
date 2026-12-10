"use client";

import { useEffect } from "react";

/*
 * A browser scrolls to the caret of a text field that gets focus, not to the
 * whole field. A tall field that starts near the lower edge of the window can
 * then stay mostly below it. After a move with the Tab key, this component
 * brings the whole field into view. It does not scroll after a click, because
 * the field is then already where the person pointed.
 */
export function KeyboardFocusInView() {
  useEffect(() => {
    let byKeyboard = false;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        byKeyboard = true;
      }
    };
    const onPointer = () => {
      byKeyboard = false;
    };
    const onFocus = (event: FocusEvent) => {
      if (byKeyboard && event.target instanceof HTMLTextAreaElement) {
        event.target.scrollIntoView({ block: "nearest" });
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocus);
    };
  }, []);
  return null;
}
