/*
 * Reads the event stream of a chat answer.
 *
 * This is the one place outside src/api that calls a backend path with fetch.
 * The typed client reads a whole response, and this response has to be read
 * piece by piece. The event types come from the generated schema, and the
 * path is checked against it.
 */
import { backendFetch, errorMessage, type Schemas } from "@/api/client";
import type { paths } from "@/api/schema";

export type ChatEvent =
  | Schemas["ChatEventUserTurn"]
  | Schemas["ChatEventRedFlag"]
  | Schemas["ChatEventDelta"]
  | Schemas["ChatEventDone"]
  | Schemas["ChatEventError"];

const MESSAGES_PATH = "/api/v1/chat/conversations/{conversation_id}/messages" satisfies keyof paths;

/* The backend refused the message before the stream started. */
export class ChatRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/*
 * Splits the text received so far into complete events and the unfinished
 * rest. An event ends with an empty line. Lines that start with a colon are
 * comments that keep the connection open, and they are skipped.
 */
export function parseEvents(buffer: string): { events: ChatEvent[]; rest: string } {
  const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = blocks.pop() ?? "";
  const events: ChatEvent[] = [];
  for (const block of blocks) {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (data !== "") {
      events.push(JSON.parse(data) as ChatEvent);
    }
  }
  return { events, rest };
}

/* Sends one message and yields the events of the answer as they arrive. */
export async function* sendMessage(
  conversationId: number,
  text: string,
  signal?: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const url = MESSAGES_PATH.replace("{conversation_id}", String(conversationId));
  const response = await backendFetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "text/event-stream" },
    body: JSON.stringify({ text } satisfies Schemas["ChatMessageIn"]),
    signal,
  });
  if (!response.ok || response.body === null) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    throw new ChatRequestError(
      errorMessage(body, "The message was not sent. Try again."),
      response.status,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const parsed = parseEvents(buffer);
    buffer = parsed.rest;
    yield* parsed.events;
  }
  yield* parseEvents(`${buffer}${decoder.decode()}\n\n`).events;
}
