import type { Metadata } from "next";

import { PageHeader } from "@/components/PageHeader";
import { UploadFlow } from "@/components/UploadFlow";

export const metadata: Metadata = { title: "Upload" };

export default function UploadPage() {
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
