import type { Metadata } from "next";

import { serverApi } from "@/api/server";
import { PageHeader } from "@/components/PageHeader";
import { ProposeForm } from "@/components/ProposeForm";

export const metadata: Metadata = { title: "Propose a category" };

export default async function ProposePage({
  searchParams,
}: {
  searchParams: Promise<{ conversation?: string }>;
}) {
  const query = await searchParams;
  const conversationId = Number(query.conversation);
  const api = await serverApi();
  const { data } = await api.GET("/api/v1/taxonomy");

  return (
    <>
      <PageHeader
        title="Which failure category is missing?"
        lead="Your proposal goes to the admins. The taxonomy does not change until they accept it and publish a new version."
      />
      {data === undefined ? (
        <p className="notice notice-error" role="alert">
          The taxonomy could not be loaded. Reload the page to try again.
        </p>
      ) : (
        <ProposeForm
          layers={data.layers.map((layer) => ({ code: layer.code, name: layer.name }))}
          conversationId={
            Number.isInteger(conversationId) && conversationId > 0 ? conversationId : null
          }
        />
      )}
    </>
  );
}
