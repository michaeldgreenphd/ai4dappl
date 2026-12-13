import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { ChatHeader } from "@/components/ChatHeader";
import { ChatView } from "@/components/ChatView";
import { ConsentForm } from "@/components/ConsentForm";
import type { ScreenContext } from "@/lib/screen";

export async function chatScreen(api: ApiClient, context: ScreenContext): Promise<ReactNode> {
  const { c } = context.query;
  const consent = await api.GET("/api/v1/consent/current");
  if (consent.data === undefined) {
    return (
      <>
        <ChatHeader title="What is your health question?" />
        <p className="notice notice-error" role="alert">
          The chat could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }

  // The consent screen comes before the first message. The backend refuses
  // the chat routes without a recorded consent, whatever this page does.
  if (!consent.data.can_chat) {
    return (
      <>
        <ChatHeader title={consent.data.document.title} consent="first" />
        <ConsentForm key={consent.data.document.version} status={consent.data} mode="first" />
      </>
    );
  }

  const conversationId = c !== undefined && /^\d+$/.test(c) ? Number(c) : null;
  const [chats, conversation] = await Promise.all([
    api.GET("/api/v1/chat/conversations"),
    conversationId === null
      ? null
      : api.GET("/api/v1/chat/conversations/{conversation_id}", {
          params: { path: { conversation_id: conversationId } },
        }),
  ]);
  const current = conversation?.data ?? null;
  const earlier = (chats.data?.items ?? []).filter((item) => item.id !== current?.id);

  return (
    <>
      <ChatHeader title="What is your health question?" />
      {conversationId !== null && current === null && (
        <p className="notice">That conversation was not found. You can start a new one below.</p>
      )}
      {/*
        A new chat gets a new key on every request, so that a visit to /chat
        always starts empty, also right after another new chat. The page is
        rendered once per request on the server, so the changing value is
        intended here.
      */}
      <ChatView
        key={current === null ? `new-${Date.now()}` : `chat-${current.id}`}
        conversation={current}
        earlier={earlier}
      />
    </>
  );
}
