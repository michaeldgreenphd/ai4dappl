import type { ReactNode } from "react";

import { PageHeader } from "@/components/PageHeader";
import { UploadFlow } from "@/components/UploadFlow";

export async function uploadScreen(): Promise<ReactNode> {
  return (
    <>
      <PageHeader
        title="Which conversations do you want to add?"
        lead="Paste a transcript or choose a file. Nothing is stored until you save."
      />
      <UploadFlow />
    </>
  );
}
