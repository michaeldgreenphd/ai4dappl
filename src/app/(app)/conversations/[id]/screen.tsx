import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { LabelingView } from "@/components/LabelingView";
import { BackLink } from "@/components/ListMemory";
import { DataSource } from "@/components/DataSource";
import { PageHeader } from "@/components/PageHeader";
import { ReviewPermission } from "@/components/ReviewPermission";
import type { ScreenContext } from "@/lib/screen";

export async function labelingScreen(api: ApiClient, context: ScreenContext): Promise<ReactNode> {
  const { id } = context.params;
  const conversationId = Number(id);
  if (!Number.isInteger(conversationId)) {
    context.notFound();
  }
  const [detail, taxonomy] = await Promise.all([
    api.GET("/api/v1/conversations/{conversation_id}", {
      params: { path: { conversation_id: conversationId } },
    }),
    api.GET("/api/v1/taxonomy"),
  ]);
  if (detail.response?.status === 403 || taxonomy.response?.status === 403) {
    return <ReviewPermission />;
  }
  if (detail.data === undefined || taxonomy.data === undefined) {
    context.notFound();
  }

  return (
    <>
      <PageHeader
        title="What went wrong in this conversation?"
        lead={
          <>
            <DataSource />
            <strong>{detail.data.conversation.title}</strong>, conversation {conversationId}
          </>
        }
        actions={
          <>
            <BackLink name="conversations" fallback="/conversations">
              Back to the list
            </BackLink>
            <Link href={`/taxonomy/propose?conversation=${conversationId}`}>
              Propose a category that is missing
            </Link>
          </>
        }
      />
      <LabelingView detail={detail.data} taxonomy={taxonomy.data} />
    </>
  );
}
