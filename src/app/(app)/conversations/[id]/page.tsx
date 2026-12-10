import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { serverApi } from "@/api/server";
import { LabelingView } from "@/components/LabelingView";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Label a conversation" };

export default async function LabelingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conversationId = Number(id);
  if (!Number.isInteger(conversationId)) {
    notFound();
  }
  const api = await serverApi();
  const [detail, taxonomy] = await Promise.all([
    api.GET("/api/v1/conversations/{conversation_id}", {
      params: { path: { conversation_id: conversationId } },
    }),
    api.GET("/api/v1/taxonomy"),
  ]);
  if (detail.data === undefined || taxonomy.data === undefined) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title="What went wrong in this conversation?"
        lead={
          <>
            {detail.data.conversation.title}.{" "}
            <Link href="/conversations">Back to the list</Link>
            {" · "}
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
