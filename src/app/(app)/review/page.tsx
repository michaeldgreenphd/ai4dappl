import type { Metadata } from "next";

import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Review" };

export default function ReviewQueuePage() {
  return (
    <>
      <PageHeader title="Which conversations need your review?" />
      <p className="muted">The review queue is built in milestone M4.</p>
    </>
  );
}
