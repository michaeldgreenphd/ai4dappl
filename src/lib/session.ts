/*
 * Reads the signed-in user and the backend's public settings for a server
 * component. The backend decides who is signed in; this file only asks.
 */
import { cache } from "react";

import type { Schemas } from "@/api/client";
import { serverApi } from "@/api/server";

export type Session =
  | { state: "signed_in"; user: Schemas["UserOut"]; meta: Schemas["MetaOut"] }
  | { state: "signed_out"; meta: Schemas["MetaOut"] }
  | { state: "backend_unreachable" };

/* `cache` makes the layout and the page of one request share one answer. */
export const getSession = cache(async (): Promise<Session> => {
  try {
    const api = await serverApi();
    const [me, meta] = await Promise.all([
      api.GET("/api/v1/auth/me"),
      api.GET("/api/v1/meta"),
    ]);
    if (meta.data === undefined) {
      return { state: "backend_unreachable" };
    }
    if (me.data === undefined) {
      return { state: "signed_out", meta: meta.data };
    }
    return { state: "signed_in", user: me.data, meta: meta.data };
  } catch {
    return { state: "backend_unreachable" };
  }
});
