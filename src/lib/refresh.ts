"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { DEMO_MODE, REFRESH_EVENT } from "./demo";

/*
 * Returns a function that reads the data of the current page again.
 *
 * In the full application this is the router's refresh: the server page runs
 * again. The demo build has no server pages, so its screens listen for an
 * event instead.
 */
export function useRefresh(): () => void {
  const router = useRouter();
  return useCallback(() => {
    router.refresh();
    if (DEMO_MODE) {
      window.dispatchEvent(new Event(REFRESH_EVENT));
    }
  }, [router]);
}
