/*
 * The conversation ids that the demo build can show.
 *
 * A static export writes one page per id of /conversations/[id] and
 * /review/[id], so the ids must be known at build time. The fixtures use the
 * first ids. A conversation that a visitor adds takes the next free id, up to
 * MAX_CONVERSATION_ID.
 */
export const FIXTURE_CONVERSATIONS = 14;
export const SPARE_CONVERSATIONS = 40;
export const MAX_CONVERSATION_ID = FIXTURE_CONVERSATIONS + SPARE_CONVERSATIONS;

export function demoConversationParams(): { id: string }[] {
  return Array.from({ length: MAX_CONVERSATION_ID }, (_, index) => ({ id: String(index + 1) }));
}
