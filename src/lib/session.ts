/*
 * Reads the signed-in user and the backend's public settings for a server
 * component. The backend decides who is signed in; this file only asks.
 */
import { cache } from "react";

import { serverApi } from "@/api/server";

import { readSession, type Session } from "./sessionState";

export type { Session } from "./sessionState";

/* `cache` makes the layout and the page of one request share one answer. */
export const getSession = cache(async (): Promise<Session> => readSession(await serverApi()));
