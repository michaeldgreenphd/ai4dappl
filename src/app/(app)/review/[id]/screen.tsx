import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { BackLink } from "@/components/ListMemory";
import { DataSource } from "@/components/DataSource";
import { PageHeader } from "@/components/PageHeader";
import { ReviewPermission } from "@/components/ReviewPermission";
import { ReviewView } from "@/components/ReviewView";
import { plural } from "@/lib/format";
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
  if (detail.response?.status === 403 || taxonomy.response?.status === 403) {
    return <ReviewPermission />;
  }
  if (detail.data === undefined || taxonomy.data === undefined) {
    context.notFound();
  }
  const next = queue.data?.waiting.find((item) => item.id !== conversationId);

  const waiting = queue.data?.waiting_total;

  return (
    <>
      <PageHeader
        title="How good is this answer?"
        lead={
          <>
            <DataSource />
            <strong>{detail.data.conversation.title}</strong>, conversation {conversationId}
            {waiting !== undefined && (
              <>
                . {waiting} {plural(waiting, "conversation is", "conversations are")} waiting for
                your review
              </>
            )}
          </>
        }
        actions={
          <>
            <BackLink name="review" fallback="/review">
              Back to the queue
            </BackLink>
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
