/*
 * The typed client for the backend API.
 *
 * Code that runs in the browser calls `api`. The request goes to /api/... on
 * this app, and the proxy route forwards it to the backend. Server components
 * call `serverApi()` from ./server.ts instead.
 *
 * The types come from schema.d.ts, which `npm run generate:api` writes from
 * the backend's openapi.json.
 */
import createClient from "openapi-fetch";

import { DEMO_MODE } from "@/lib/demo";

import type { components, paths } from "./schema";

export type Schemas = components["schemas"];
export type Role = Schemas["Role"];

/*
 * The demo build has no backend. Its requests go to the mock backend in
 * src/demo, which runs in the browser.
 *
 * The condition is written out, instead of using DEMO_MODE, so that the
 * bundler sees a constant and leaves the mock backend and its fixtures out of
 * the full application. scripts/check-full-build.mjs checks that.
 */
async function demoFetch(request: Request): Promise<Response> {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    const { handleDemoRequest } = await import("@/demo/backend");
    return handleDemoRequest(request);
  }
  throw new Error("The mock backend is part of the demo build only.");
}

/*
 * `fetch` for a backend path. Use it only where the typed client cannot read
 * the response: the chat stream and file downloads.
 */
export function backendFetch(path: string, init?: RequestInit): Promise<Response> {
  if (DEMO_MODE) {
    return demoFetch(new Request(new URL(path, window.location.origin), init));
  }
  return fetch(path, init);
}

export const api = createClient<paths>({
  baseUrl: "",
  ...(DEMO_MODE ? { fetch: demoFetch } : {}),
});

/* The type of the typed client, in the browser and on the server. */
export type ApiClient = typeof api;

/*
 * Returns the message that the backend sent with a failed request.
 * The backend writes these messages for the person using the page.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (typeof error === "string" && error.trim() !== "") {
    return error;
  }
  if (error !== null && typeof error === "object" && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message.trim() !== "") {
      return message;
    }
  }
  if (error !== null && typeof error === "object" && "detail" in error) {
    const detail = (error as { detail: unknown }).detail;
    if (typeof detail === "string" && detail.trim() !== "") {
      return detail;
    }
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) =>
          item !== null && typeof item === "object" && "msg" in item
            ? String((item as { msg: unknown }).msg)
            : "",
        )
        .filter((message) => message !== "");
      if (messages.length > 0) {
        return messages.join(" ");
      }
    }
    if (detail !== null && typeof detail === "object" && "message" in detail) {
      const message = (detail as { message: unknown }).message;
      if (typeof message === "string" && message.trim() !== "") {
        return message;
      }
    }
  }
  return fallback;
}
