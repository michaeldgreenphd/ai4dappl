"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";

import { api, errorMessage, type Schemas } from "@/api/client";
import { EmergencyGuidance } from "@/components/EmergencyGuidance";
import { ChatRequestError, sendMessage } from "@/lib/chatStream";
import { dateTime } from "@/lib/format";
import { replaceUrlQuietly } from "@/lib/demo";

import styles from "./ChatView.module.css";

type Turn = Schemas["TurnPublic"];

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
  const endRef = useRef<HTMLDivElement>(null);
  const busy = streaming !== null;

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [turns.length, streaming]);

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
    setStreaming("");
    let answered = false;
    try {
      const id = await ensureConversation();
      if (id === null) {
        return;
      }
      setDraft("");
      for await (const event of sendMessage(id, text)) {
        if (event.type === "user_turn") {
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
        } else if (event.type === "done") {
          answered = true;
          setStreaming(null);
          setTurns((current) => [...current, event.turn]);
        } else if (event.type === "error") {
          setError(event.message);
        }
      }
    } catch (caught) {
      if (caught instanceof ChatRequestError) {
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
      setStreaming(null);
    }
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
      <div className={styles.log} role="log" aria-label="Conversation">
        {turns.length === 0 && !busy && (
          <p className="muted">
            Describe what is going on in your own words. The answer comes from an AI model. The
            study does not show which one.
          </p>
        )}
        <ol className={styles.turns}>
          {turns.map((turn) => (
            <li key={turn.id} className={styles.item}>
              <div className={styles.turn} data-role={turn.role}>
                <p className={styles.speaker}>{turn.role === "user" ? "You" : "Assistant"}</p>
                {turn.text.trim() === "" ? (
                  <p className="muted">The assistant gave no answer to this message.</p>
                ) : (
                  <p className={styles.text}>{turn.text}</p>
                )}
              </div>
              {turn.role === "user" && (
                <EmergencyGuidance
                  items={turn.red_flags ?? []}
                  announce={turn.id === liveTurnId}
                />
              )}
            </li>
          ))}
        </ol>
      </div>

      {busy && (
        <>
          <p className="visually-hidden" role="status">
            The assistant is writing an answer.
          </p>
          {/* The finished answer is announced from the log above. */}
          <div className={styles.turn} data-role="assistant" aria-hidden="true">
            <p className={styles.speaker}>Assistant</p>
            <p className={styles.text}>{streaming === "" ? "Writing an answer..." : streaming}</p>
          </div>
        </>
      )}

      {error !== null && (
        <p className="notice notice-error" role="alert">
          {error}{" "}
          {needsConsent && <Link href="/chat/consent">Read the consent text</Link>}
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
                  <Link href={`/chat?c=${item.id}`}>{item.title || "Conversation"}</Link>{" "}
                  <span className="muted small">
                    {dateTime(item.last_activity_at)}
                    {item.status === "closed" ? ", ended" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="small">
          {conversationId !== null && !closed && (
            <>
              <Link href="/chat">Start a new conversation</Link> ·{" "}
            </>
          )}
          <Link href="/chat/consent">Change your consent choices</Link>
        </p>
      </nav>
    </div>
  );
}
