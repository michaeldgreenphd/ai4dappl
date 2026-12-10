/*
 * The state of the demo: the bundled fixtures plus every change that the
 * visitor made, kept in localStorage.
 */
import { FIXTURES } from "./fixtures";
import { STORAGE_KEY } from "./keys";
import type { DemoState } from "./types";

/* Ids of records that a visitor adds start here, above every fixture id. */
const FIRST_NEW_ID = 10_000;
const HOUR_MS = 60 * 60 * 1000;

/* Returns a copy in which every timestamp (a key that ends in `_at`) is moved
 * by the same amount. */
export function shiftDates<T>(value: T, deltaMs: number): T {
  if (Array.isArray(value)) {
    return value.map((item) => shiftDates(item, deltaMs)) as T;
  }
  if (value !== null && typeof value === "object") {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (key.endsWith("_at") && typeof item === "string") {
        copy[key] = new Date(Date.parse(item) + deltaMs).toISOString();
      } else {
        copy[key] = shiftDates(item, deltaMs);
      }
    }
    return copy as T;
  }
  return value;
}

/*
 * The fixtures as a fresh state. The timestamps are moved so that the newest
 * fixture conversation is one hour old on the visitor's first request.
 * Without that, "in the last 7 days" would be empty a week after the capture.
 */
export function initialState(now: number = Date.now()): DemoState {
  const dateShiftMs = now - HOUR_MS - Date.parse(FIXTURES.capturedAt);
  const fixtures = shiftDates(FIXTURES, dateShiftMs);
  const userId = new Map(fixtures.users.map((user) => [user.username, user.id]));
  const idOf = (username: string): number => userId.get(username) ?? 0;

  return {
    fixtureVersion: FIXTURES.capturedAt,
    dateShiftMs,
    nextId: FIRST_NEW_ID,
    sessionUserId: null,
    users: fixtures.users,
    consents: fixtures.consents.flatMap((item) =>
      item.record === null ? [] : [{ user_id: idOf(item.username), record: item.record }],
    ),
    conversations: fixtures.conversations.map((item) => ({
      conversation: item.conversation,
      owner_id: idOf(item.owner),
      last_activity_at: item.last_activity_at,
    })),
    labels: fixtures.conversations.flatMap((item) =>
      item.labels.map(({ labeler, ...label }) => ({ ...label, labeler_id: idOf(labeler) })),
    ),
    reviews: fixtures.conversations.flatMap((item) =>
      item.reviews.map(({ reviewer, ...review }) => ({ ...review, reviewer_id: idOf(reviewer) })),
    ),
    proposals: fixtures.proposals.map((proposal) => ({
      ...proposal,
      proposer_id: idOf(proposal.proposed_by),
    })),
    redFlagHits: fixtures.redFlagHits.map((hit) => ({
      id: hit.id,
      conversation_id: hit.conversation_id,
      turn_index: hit.turn_index,
      rule_id: hit.rule_id,
      label: hit.label,
      matched_text: hit.matched_text,
      created_at: hit.created_at,
    })),
    live: fixtures.taxonomy,
    draft: null,
    admin: null,
  };
}

/* Reads the stored state. Starts from the fixtures when nothing is stored,
 * when the stored text cannot be read, or when the fixtures have changed. */
export function loadState(): DemoState {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      const state = JSON.parse(stored) as DemoState;
      if (state.fixtureVersion === FIXTURES.capturedAt) {
        return state;
      }
    }
  } catch {
    // Fall through to a fresh state.
  }
  return initialState();
}

export function saveState(state: DemoState): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
