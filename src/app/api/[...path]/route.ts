/*
 * Proxy: forwards /api/v1/* on this app to the backend.
 *
 * The browser never calls the backend directly, so the session cookie belongs
 * to this app's address. The response body is passed through as a stream,
 * which the chat page needs.
 */
import type { NextRequest } from "next/server";

import { backendUrl } from "@/api/server";

export const dynamic = "force-dynamic";

const REQUEST_HEADERS = ["accept", "content-type", "cookie"];
const RESPONSE_HEADERS = ["content-type", "content-disposition", "cache-control"];
const STATUS_WITHOUT_BODY = new Set([204, 205, 304]);

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: NextRequest, context: Context): Promise<Response> {
  const { path } = await context.params;
  if (path[0] !== "v1") {
    return Response.json({ detail: "Not found." }, { status: 404 });
  }

  const target = new URL(
    `/api/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`,
    backendUrl(),
  );
  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) {
      headers.set(name, value);
    }
  }
  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return Response.json(
      { detail: "The backend cannot be reached. Check that it is running." },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) {
      responseHeaders.set(name, value);
    }
  }
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", cookie);
  }
  const body = STATUS_WITHOUT_BODY.has(upstream.status) ? null : upstream.body;
  return new Response(body, { status: upstream.status, headers: responseHeaders });
}

export {
  forward as GET,
  forward as POST,
  forward as PUT,
  forward as PATCH,
  forward as DELETE,
};
