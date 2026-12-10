import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { serverApi } from "@/api/server";
import { PageHeader } from "@/components/PageHeader";
import { ReviewView } from "@/components/ReviewView";

export const metadata: Metadata = { title: "Review a conversation" };

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conversationId = Number(id);
  if (!Number.isInteger(conversationId)) {
    notFound();
  }
  const api = await serverApi();
  const [detail, taxonomy, queue] = await Promise.all([
    api.GET("/api/v1/review/conversations/{conversation_id}", {
      params: { path: { conversation_id: conversationId } },
    }),
    api.GET("/api/v1/taxonomy"),
    api.GET("/api/v1/review/queue", { params: { query: { limit: 2 } } }),
  ]);
  if (detail.data === undefined || taxonomy.data === undefined) {
    notFound();
  }
  const next = queue.data?.waiting.find((item) => item.id !== conversationId);

  return (
    <>
      <PageHeader
        title="How good is this answer?"
        lead={
          <>
            {detail.data.conversation.title}. <Link href="/review">Back to the queue</Link>
            {" · "}
            <Link href={`/taxonomy/propose?conversation=${conversationId}`}>
              Propose a category that is missing
            </Link>
          </>
        }
      />
      {/* A new key for each conversation, so that no grade carries over to the next one. */}
      <ReviewView
        key={conversationId}
        detail={detail.data}
        taxonomy={taxonomy.data}
        nextId={next?.id ?? null}
      />
    </>
  );
}
