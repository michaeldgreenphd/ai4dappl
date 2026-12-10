"use client";

import { useEffect } from "react";

const QUESTION = "Your changes on this page are not saved. Leave the page without saving?";

/*
 * Asks before the reader leaves a page with changes that are not saved: when
 * the tab closes or reloads, and when the reader follows a link inside the
 * app. Limit: the browser's back button is not covered.
 */
export function useUnsavedWarning(unsaved: boolean): void {
  useEffect(() => {
    if (!unsaved) {
      return;
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (link === null || link === undefined) {
        return;
      }
      const target = link.getAttribute("target");
      const href = link.getAttribute("href") ?? "";
      if ((target !== null && target !== "_self") || href.startsWith("#")) {
        return;
      }
      if (!window.confirm(QUESTION)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    // The capture phase runs before the link's own handler.
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [unsaved]);
}
