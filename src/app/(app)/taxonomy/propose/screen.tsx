import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { PageHeader } from "@/components/PageHeader";
import { ReviewPermission } from "@/components/ReviewPermission";
import { ProposeForm } from "@/components/ProposeForm";
import type { ScreenContext } from "@/lib/screen";

export async function proposeScreen(api: ApiClient, context: ScreenContext): Promise<ReactNode> {
  const query = context.query;
  const conversationId = Number(query.conversation);
  const { data, response } = await api.GET("/api/v1/taxonomy");
  if (response?.status === 403) {
    return <ReviewPermission />;
  }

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
