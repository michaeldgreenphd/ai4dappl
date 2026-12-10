"use client";

import { type RefObject, useEffect, useState } from "react";

/*
 * Reports whether the content of an element is larger than the element along
 * one axis. The answer is null until the element was measured in the browser.
 */
export function useOverflow(ref: RefObject<HTMLElement | null>, axis: "x" | "y"): boolean | null {
  const [overflowing, setOverflowing] = useState<boolean | null>(null);

  useEffect(() => {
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
