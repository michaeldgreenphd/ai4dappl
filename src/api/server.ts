/*
 * The typed client for server components and route handlers.
 *
 * It calls the backend directly at BACKEND_URL and passes the session cookie
 * of the current request. Do not import this file from a client component.
 */
import createClient from "openapi-fetch";
import { cookies } from "next/headers";

import type { paths } from "./schema";

export function backendUrl(): string {
  return process.env.BACKEND_URL ?? "http://localhost:8000";
}

export async function serverApi() {
  const cookieStore = await cookies();
  return createClient<paths>({
    baseUrl: backendUrl(),
    headers: { cookie: cookieStore.toString() },
    cache: "no-store",
  });
}
