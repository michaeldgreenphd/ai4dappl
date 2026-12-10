import type { Metadata } from "next";

import { serverApi } from "@/api/server";
import { AddModelForm, ModelRotation } from "@/components/ModelRotation";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Models" };

export default async function ModelsPage() {
  const api = await serverApi();
  const { data } = await api.GET("/api/v1/admin/models");
  const header = (
    <PageHeader
      title="Which models answer chat messages?"
      lead="Each new conversation gets one model by a weighted random draw. Testers and reviewers never see which model answered."
    />
  );
  if (data === undefined) {
    return (
      <>
        {header}
        <p className="notice notice-error" role="alert">
          The models could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }
  return (
    <>
      {header}
      <ModelRotation models={data} />
      <section className="stack section" aria-labelledby="add-model">
        <h2 id="add-model">Add a model</h2>
        <p className="muted small">
          A model is never deleted, because conversations refer to it. Switch it off instead.
        </p>
        <AddModelForm />
      </section>
    </>
  );
}
