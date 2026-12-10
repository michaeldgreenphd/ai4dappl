/*
 * Runs a screen on the server, for a page of the full application.
 * Do not import this file from a client component.
 */
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { serverApi } from "@/api/server";

import type { Screen } from "./screen";

export type PageProps = {
  params?: Promise<Record<string, string | undefined>>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function serverScreen(screen: Screen, props: PageProps): Promise<ReactNode> {
  const [api, params, search] = await Promise.all([serverApi(), props.params, props.searchParams]);
  const query: Record<string, string | undefined> = {};
  for (const [name, value] of Object.entries(search ?? {})) {
    query[name] = Array.isArray(value) ? value[0] : value;
  }
  return screen(api, { query, params: params ?? {}, notFound: () => notFound() });
}
