"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";

import { api, errorMessage, type Schemas } from "@/api/client";
import { EmergencyGuidance } from "@/components/EmergencyGuidance";
import { ChatRequestError, sendMessage } from "@/lib/chatStream";
import { dateTime } from "@/lib/format";
import { ASSISTANT_NAME } from "@/lib/brand";
import { DEMO_MODE, replaceUrlQuietly } from "@/lib/demo";

import styles from "./ChatView.module.css";

type Turn = Schemas["TurnPublic"];

/* How far from the end of the chat the reader may be and still follow it. */
const FOLLOW_SLACK_PX = 96;

/* How often and how long to wait for the stored part of a stopped answer. */
const STORED_ANSWER_WAITS_MS = [250, 750];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/*
 * What the page says after the reader stopped an answer. Each note states
 * only what the backend confirmed: a message or a part of an answer counts as
 * saved when the backend returned it.
 */
const STOP_NOTES = {
  partSaved: "You stopped the answer. The part that had arrived was saved.",
  noPartSaved:
    "You stopped the answer. No part of it was saved. Your message was saved, and you can send another one.",
  messageNotSaved:
    "You stopped before your message was saved. It is still in the message field, and you can send it again.",
  answerNotChecked:
    "You stopped the answer. Your message was saved. It could not be checked whether a part of the answer was saved. Reload the page to see what was saved.",
  nothingChecked:
    "You stopped the answer. It could not be checked whether your message was saved. It is still in the message field. Reload the page to see what was saved.",
} as const;

type StopOutcome = keyof typeof STOP_NOTES;

type Props = {
  /* The chat to continue, or null for a new one. */
  conversation: Schemas["ConversationPublic"] | null;
  /* The user's other chats, newest first. */
  earlier: Schemas["ChatSummary"][];
};

/*
 * One chat. The backend assigns the model, runs the red-flag check and
 * enforces the consent. This component sends the message, shows the answer as
 * it arrives, and shows the emergency guidance above the answer whenever the
 * backend sends it. It never receives the name of the model.
 *
 * While an answer arrives, the page says so and offers a control that stops
 * it. The backend keeps the part of a stopped answer that had arrived, and the
 * page then shows that stored part. The page follows the answer only while
 * the reader is at the end of the chat. A reader who scrolled up stays there
 * and gets a control that jumps to the latest message.
 */
export function ChatView({ conversation, earlier }: Props) {
  const [conversationId, setConversationId] = useState<number | null>(conversation?.id ?? null);
  const [turns, setTurns] = useState<Turn[]>(conversation?.turns ?? []);
  const [closed, setClosed] = useState(conversation?.status === "closed");
  const [draft, setDraft] = useState("");
  /* The answer so far, while it is arriving. Null when no answer is arriving. */
  const [streaming, setStreaming] = useState<string | null>(null);
  /* The user turn whose guidance has just arrived, to announce it once. */
  const [liveTurnId, setLiveTurnId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsConsent, setNeedsConsent] = useState(false);
  /* What happened to the last answer that the reader stopped, in words. */
  const [stopNote, setStopNote] = useState<string | null>(null);
  /* True while there is a newer message below the part that the reader sees. */
  const [behind, setBehind] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  /* True while the reader is at the end of the chat. */
  const follow = useRef(true);
  const busy = streaming !== null;

  useEffect(() => {
    function onScroll() {
      const end = endRef.current;
      if (end === null) {
        return;
      }
      const atEnd = end.getBoundingClientRect().top <= window.innerHeight + FOLLOW_SLACK_PX;
      follow.current = atEnd;
      if (atEnd) {
        setBehind(false);
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (follow.current) {
      endRef.current?.scrollIntoView?.({ block: "end" });
    }
  }, [turns.length, streaming]);

  // After a stop the button that had the focus is gone. The message field
  // takes the focus, so that a keyboard user can go on. The field is disabled
  // while an answer arrives, and a disabled field cannot take the focus, so
  // this waits until both hold: the note is set and no answer is arriving.
  useEffect(() => {
    if (stopNote !== null && !busy) {
      messageRef.current?.focus();
    }
  }, [stopNote, busy]);

  /* New text arrived. A reader who scrolled up is told, and is not moved. */
  function noteNewText() {
    if (!follow.current) {
      setBehind(true);
    }
  }

  function jumpToLatest() {
    follow.current = true;
    setBehind(false);
    endRef.current?.scrollIntoView?.({ block: "end" });
  }

  /*
   * Reads what the backend stored after the reader stopped an answer, shows
   * the stored turns and returns what was saved. The backend stores the part
   * that had arrived a moment after the connection closes, so this asks more
   * than once.
   *
   * `sent` is the number of turns that the conversation holds once the
   * message is stored. `confirmed` is true when the backend already sent the
   * stored message back.
   */
  async function showStoredTurns(
    id: number,
    sent: number,
    confirmed: boolean,
  ): Promise<StopOutcome> {
    /* Null: the conversation could not be read, so the page does not know. */
    let messageStored: boolean | null = confirmed ? true : null;
    let answerChecked = false;
    for (const pause of STORED_ANSWER_WAITS_MS) {
      await wait(pause);
      try {
        const result = await api.GET("/api/v1/chat/conversations/{conversation_id}", {
          params: { path: { conversation_id: id } },
        });
        const stored = result.data?.turns;
        if (stored === undefined) {
          continue;
        }
        if (stored.length >= sent && stored[sent - 1]?.role === "user") {
          messageStored = true;
          answerChecked = true;
          setTurns(stored);
          if (stored.length > sent && stored.at(-1)?.role === "assistant") {
            return "partSaved";
          }
        } else if (!confirmed) {
          messageStored = false;
        }
      } catch {
        // The next attempt, or the outcome below, covers this.
      }
    }
    if (messageStored === null) {
      return "nothingChecked";
    }
    if (!messageStored) {
      return "messageNotSaved";
    }
    return answerChecked ? "noPartSaved" : "answerNotChecked";
  }

  async function ensureConversation(): Promise<number | null> {
    if (conversationId !== null) {
      return conversationId;
    }
    const result = await api.POST("/api/v1/chat/conversations");
    if (result.data === undefined) {
      setNeedsConsent(result.response.status === 403);
      setError(errorMessage(result.error, "The conversation could not be started. Try again."));
      return null;
    }
    setConversationId(result.data.id);
    // Keep the address in step, so that a reload shows this conversation.
    replaceUrlQuietly(`/chat?c=${result.data.id}`);
    return result.data.id;
  }

  async function send(text: string) {
    setError(null);
    setNeedsConsent(false);
    setStopNote(null);
    setStreaming("");
    follow.current = true;
    setBehind(false);
    const controller = new AbortController();
    abortRef.current = controller;
    let answered = false;
    let id: number | null = null;
    /* The number of turns that the backend holds once the message is stored. */
    let sent = turns.length + 1;
    /* True once the backend sent the stored message back. */
    let confirmed = false;
    try {
      id = await ensureConversation();
      if (id === null) {
        return;
      }
      if (controller.signal.aborted) {
        // The reader stopped while the conversation was being started. The
        // message was not sent, so it stays in the field.
        setStopNote(STOP_NOTES.messageNotSaved);
        return;
      }
      setDraft("");
      for await (const event of sendMessage(id, text, controller.signal)) {
        if (event.type === "user_turn") {
          confirmed = true;
          sent = event.turn.index + 1;
          setTurns((current) => [...current, event.turn]);
          if ((event.turn.red_flags ?? []).length > 0) {
            setLiveTurnId(event.turn.id);
          }
        } else if (event.type === "red_flag") {
          // The user turn already carries the guidance. This covers a turn without it.
          setTurns((current) =>
            current.map((turn, index) =>
              index === current.length - 1 && (turn.red_flags ?? []).length === 0
                ? { ...turn, red_flags: event.items }
                : turn,
            ),
          );
        } else if (event.type === "delta") {
          setStreaming((current) => (current ?? "") + event.text);
          noteNewText();
        } else if (event.type === "done") {
          answered = true;
          setStreaming(null);
          setTurns((current) => [...current, event.turn]);
          noteNewText();
        } else if (event.type === "error") {
          setError(event.message);
        }
      }
    } catch (caught) {
      if (controller.signal.aborted) {
        if (!answered && id !== null) {
          const outcome = await showStoredTurns(id, sent, confirmed);
          if (outcome === "messageNotSaved" || outcome === "nothingChecked") {
            // The backend does not hold the message, or the page does not
            // know. The message goes back into the field.
            setDraft((current) => (current === "" ? text : current));
          }
          setStopNote(STOP_NOTES[outcome]);
        }
      } else if (caught instanceof ChatRequestError) {
        setNeedsConsent(caught.status === 403);
        setClosed((current) => current || caught.status === 409);
        setError(caught.message);
        setDraft((current) => (current === "" ? text : current));
      } else {
        setError(
          answered
            ? "The connection was lost after the answer arrived."
            : "The connection was lost before the answer was complete. Reload the page to see what was saved.",
        );
      }
    } finally {
      abortRef.current = null;
      setStreaming(null);
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (text !== "" && !busy) {
      void send(text);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends. Shift and Enter starts a new line.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function end() {
    if (conversationId === null) {
      return;
    }
    setError(null);
    try {
      const result = await api.POST("/api/v1/chat/conversations/{conversation_id}/end", {
        params: { path: { conversation_id: conversationId } },
      });
      if (result.data === undefined) {
        setError(errorMessage(result.error, "The conversation was not ended. Try again."));
        return;
      }
      setClosed(true);
    } catch {
      setError("The conversation was not ended because the backend cannot be reached.");
    }
  }

  return (
    <div className={styles.chat}>
      <div role="log" aria-label="Conversation">
        {turns.length === 0 && !busy && (
          <p>
            {DEMO_MODE
              ? `In the study, ${ASSISTANT_NAME} is the AI assistant.`
              : `Describe what is going on in your own words. ${ASSISTANT_NAME}, the AI assistant of this study, answers.`}{" "}
            Different AI models answer as {ASSISTANT_NAME}, and the study does not show which one.
          </p>
        )}
        {(turns.length > 0 || busy) && (
          <ol className={styles.turns}>
            {turns.map((turn) => (
              <li key={turn.id} className={styles.item}>
                <div className={styles.turn} data-role={turn.role}>
                  <p className={styles.speaker}>{turn.role === "user" ? "You" : ASSISTANT_NAME}</p>
                  {turn.text.trim() === "" ? (
                    <p className="muted">{ASSISTANT_NAME} gave no answer to this message.</p>
                  ) : (
                    <p className={styles.text}>{turn.text}</p>
                  )}
                </div>
                {turn.role === "user" && (turn.red_flags ?? []).length > 0 && (
                  <div className={styles.guidance}>
                    <EmergencyGuidance
                      items={turn.red_flags ?? []}
                      announce={turn.id === liveTurnId}
                    />
                  </div>
                )}
              </li>
            ))}
            {busy && streaming !== "" && (
              // The finished answer is announced from the log when it is complete.
              <li className={styles.item} aria-hidden="true">
                <div className={styles.turn} data-role="assistant">
                  <p className={styles.speaker}>{ASSISTANT_NAME}</p>
                  <p className={styles.text}>{streaming}</p>
                </div>
              </li>
            )}
          </ol>
        )}
      </div>

      {busy && (
        <div className={styles.writing}>
          <p role="status">{ASSISTANT_NAME} is writing an answer.</p>
          <button type="button" className="button button-secondary" onClick={stop}>
            Stop the answer
          </button>
        </div>
      )}

      {!busy && stopNote !== null && (
        <p className="notice" role="status">
          {stopNote}
        </p>
      )}

      {behind && (
        <button
          type="button"
          className={`button button-secondary ${styles.jump}`}
          onClick={jumpToLatest}
        >
          Jump to the latest message
        </button>
      )}

      {error !== null && (
        <p className="notice notice-error" role="alert">
          {error} {needsConsent && <Link href="/chat/consent">Read the consent text</Link>}
        </p>
      )}

      {closed ? (
        <div className={`notice ${styles.ended}`}>
          <p>This conversation has ended. It takes no further message.</p>
          <Link className="button" href="/chat">
            Start a new conversation
          </Link>
        </div>
      ) : (
        <form className={styles.composer} onSubmit={onSubmit}>
          <div className="field">
            <label className="label" htmlFor="chat-message">
              Your message
            </label>
            <span className="hint" id="chat-message-hint">
              Do not enter a name, a date of birth, an address or a phone number. Press Enter to
              send, or Shift and Enter for a new line.
            </span>
            <textarea
              ref={messageRef}
              id="chat-message"
              className="textarea"
              rows={3}
              aria-describedby="chat-message-hint"
              value={draft}
              disabled={busy}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
            />
          </div>
          <div className="row">
            <button className="button" type="submit" disabled={busy || draft.trim() === ""}>
              Send
            </button>
            {conversationId !== null && turns.length > 0 && (
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={end}
              >
                End this conversation
              </button>
            )}
          </div>
        </form>
      )}
      <div ref={endRef} />

      <nav className={styles.more} aria-label="Other conversations and consent">
        {earlier.length > 0 && (
          <>
            <h2 className={styles.moreHeading}>Your other conversations</h2>
            <ul className={styles.earlier}>
              {earlier.map((item) => (
                <li key={item.id}>
                  <Link href={`/chat?c=${item.id}`}>{item.title || "Conversation"}</Link>
                  <span className="muted small">
                    {dateTime(item.last_activity_at)}
                    {item.status === "closed" ? ", ended" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className={styles.links}>
          {conversationId !== null && !closed && <Link href="/chat">Start a new conversation</Link>}
          <Link href="/chat/consent">Change your consent choices</Link>
        </p>
      </nav>
    </div>
  );
}
