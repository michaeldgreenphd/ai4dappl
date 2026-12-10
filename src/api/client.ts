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

import type { components, paths } from "./schema";

export type Schemas = components["schemas"];
export type Role = Schemas["Role"];

export const api = createClient<paths>({ baseUrl: "" });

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
