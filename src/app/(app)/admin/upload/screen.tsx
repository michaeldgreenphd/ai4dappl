import type { ReactNode } from "react";

import { PageHeader } from "@/components/PageHeader";
import { UploadFlow } from "@/components/UploadFlow";
import { DEMO_MODE } from "@/lib/demo";

export async function uploadScreen(): Promise<ReactNode> {
  return (
    <>
      <PageHeader
        title="Which conversations do you want to add?"
        lead={
          <>
            <strong>Use only synthetic or de-identified text.</strong>{" "}
            {DEMO_MODE
              ? "Use fictional examples in this demo. Your saved changes stay in this browser."
              : "Remove identifying details before you send text for preview."}
          </>
        }
      />
      <UploadFlow />
    </>
  );
}
