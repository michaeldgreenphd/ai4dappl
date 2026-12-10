import type { Metadata } from "next";

import { serverApi } from "@/api/server";
import { ChatView } from "@/components/ChatView";
import { ConsentForm } from "@/components/ConsentForm";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Chat" };

/* Every chat screen carries this line (AGENTS.md). */
const RESEARCH_NOTICE =
  "This is a research tool, not a clinical service. In an emergency, call 911.";

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const { c } = await searchParams;
  const api = await serverApi();
  const consent = await api.GET("/api/v1/consent/current");
  if (consent.data === undefined) {
    return (
      <>
        <PageHeader title="What is your health question?" lead={RESEARCH_NOTICE} />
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
        <PageHeader
          title={consent.data.document.title}
          lead={consent.data.document.intro}
        />
        <ConsentForm status={consent.data} mode="first" />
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
      <PageHeader title="What is your health question?" lead={RESEARCH_NOTICE} />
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
        // eslint-disable-next-line react-hooks/purity
        key={current === null ? `new-${Date.now()}` : `chat-${current.id}`}
        conversation={current}
        earlier={earlier}
      />
    </>
  );
}
