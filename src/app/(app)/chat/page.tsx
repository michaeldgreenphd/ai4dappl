import type { Metadata } from "next";

import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Chat" };

export default function ChatPage() {
  return (
    <>
      <PageHeader title="What health question do you want to ask?" />
      <p className="muted">
        This is a research tool, not a clinical service. The chat is built in milestone M3.
      </p>
    </>
  );
}
