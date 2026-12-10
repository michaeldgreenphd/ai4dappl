/*
 * Asks the backend who is signed in. The server components use this through
 * src/lib/session.ts, and the demo build uses it in the browser.
 */
import type { ApiClient, Schemas } from "@/api/client";

export type Session =
  | { state: "signed_in"; user: Schemas["UserOut"]; meta: Schemas["MetaOut"] }
  | { state: "signed_out"; meta: Schemas["MetaOut"] }
  | { state: "backend_unreachable" };

export async function readSession(api: ApiClient): Promise<Session> {
  try {
    const [me, meta] = await Promise.all([api.GET("/api/v1/auth/me"), api.GET("/api/v1/meta")]);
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
}
