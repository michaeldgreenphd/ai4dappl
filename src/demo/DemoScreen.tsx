"use client";

import { useParams, useSearchParams } from "next/navigation";
import { type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from "react";

import { api } from "@/api/client";
import { clearQuietSearch, isQuietSearch, REFRESH_EVENT } from "@/lib/demo";

import { type ScreenName, SCREENS } from "./screens";

class NotFoundSignal extends Error {}

type Loaded =
  | { state: "loading" }
  | { state: "ready"; content: ReactNode }
  | { state: "missing" }
  | { state: "failed" };

function Body({ name }: { name: ScreenName }) {
  const search = useSearchParams().toString();
  const routeParams = JSON.stringify(useParams());
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const latest = useRef(0);

  const load = useCallback(async () => {
    const run = (latest.current += 1);
    const params: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(JSON.parse(routeParams) as Record<string, unknown>)) {
      params[key] = Array.isArray(value) ? String(value[0]) : String(value);
    }
    let next: Loaded;
    try {
      const content = await SCREENS[name](api, {
        query: Object.fromEntries(new URLSearchParams(search)),
        params,
        notFound: () => {
          throw new NotFoundSignal();
        },
      });
      next = { state: "ready", content };
    } catch (error) {
      next = { state: error instanceof NotFoundSignal ? "missing" : "failed" };
    }
    // A slower, older run must not replace a newer one.
    if (run === latest.current) {
      setLoaded(next);
    }
  }, [name, search, routeParams]);

  useEffect(() => {
    // The chat page changes its own address after the first message. The
    // screen on display already belongs to that address.
    if (isQuietSearch(search === "" ? "" : `?${search}`)) {
      return;
    }
    clearQuietSearch();
    void load();
  }, [load, search]);

  useEffect(() => {
    const refresh = () => void load();
    window.addEventListener(REFRESH_EVENT, refresh);
    return () => window.removeEventListener(REFRESH_EVENT, refresh);
  }, [load]);

  if (loaded.state === "ready") {
    return loaded.content;
  }
  if (loaded.state === "missing") {
    return (
      <>
        <h1>This page does not exist</h1>
        <p>The demo has no conversation with this number. Choose a page from the menu.</p>
      </>
    );
  }
  if (loaded.state === "failed") {
    return (
      <p className="notice notice-error" role="alert">
        This page could not be loaded. Choose &quot;Reset demo data&quot; at the top of the page,
        then try again.
      </p>
    );
  }
  return (
    <p className="muted" role="status">
      Loading.
    </p>
  );
}

/*
 * Renders one screen in the browser. The screen is the same function that the
 * server page of the full application calls, here with the client that talks
 * to the mock backend.
 */
export function DemoScreen({ name }: { name: ScreenName }) {
  return (
    <Suspense fallback={null}>
      <Body name={name} />
    </Suspense>
  );
}
