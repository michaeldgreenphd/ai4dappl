"use client";

import { type RefObject, useLayoutEffect, useState } from "react";

/*
 * Reports whether the content of an element is larger than the element along
 * one axis. The answer is null until the element was measured in the browser.
 *
 * The first measurement runs in a layout effect, and React renders its result
 * before the browser paints. What depends on the answer (the hint above a wide
 * table, the styles of its scroll area) is therefore in place in the first
 * frame. Code that waits one animation frame after its own effect, such as
 * the return to a position in a list (ListMemory), reads the final layout.
 * With a passive effect the hint could arrive one frame later and move the
 * rows after the position was restored.
 */
export function useOverflow(ref: RefObject<HTMLElement | null>, axis: "x" | "y"): boolean | null {
  const [overflowing, setOverflowing] = useState<boolean | null>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (node === null || typeof ResizeObserver === "undefined") {
      return;
    }
    const measure = () => {
      setOverflowing(
        axis === "x"
          ? node.scrollWidth > node.clientWidth + 1
          : node.scrollHeight > node.clientHeight + 1,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    for (const child of node.children) {
      observer.observe(child);
    }
    return () => observer.disconnect();
  }, [ref, axis]);

  return overflowing;
}
