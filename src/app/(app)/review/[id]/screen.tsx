import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { PageHeader } from "@/components/PageHeader";
import { ReviewView } from "@/components/ReviewView";
import type { ScreenContext } from "@/lib/screen";

export async function reviewScreen(api: ApiClient, context: ScreenContext): Promise<ReactNode> {
  const { id } = context.params;
  const conversationId = Number(id);
  if (!Number.isInteger(conversationId)) {
    context.notFound();
  }
  const [detail, taxonomy, queue] = await Promise.all([
    api.GET("/api/v1/review/conversations/{conversation_id}", {
      params: { path: { conversation_id: conversationId } },
    }),
    api.GET("/api/v1/taxonomy"),
    api.GET("/api/v1/review/queue", { params: { query: { limit: 2 } } }),
  ]);
  if (detail.data === undefined || taxonomy.data === undefined) {
    context.notFound();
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
