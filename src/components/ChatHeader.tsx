import Link from "next/link";

import { PageHeader } from "@/components/PageHeader";
import { DEMO_MODE } from "@/lib/demo";

/* The study form has the research notice in its introduction. Include the
 * same limit on the chat and when the form cannot be loaded. */
export function ChatHeader({
  title,
  consent,
}: {
  title: string;
  consent?: "first" | "change";
}) {
  return (
    <PageHeader
      title={title}
      lead={
        <>
          {DEMO_MODE && (
            <>
              <strong>This demo uses scripted replies.</strong> Your messages and choices stay in
              this browser. Use fictional examples only.
              <br />
            </>
          )}
          {consent === undefined && "This is a research tool, not a clinical service. "}
          For medical care, contact a clinician.
        </>
      }
      actions={
        <>
          <a href="tel:911">Call 911 for a U.S. emergency</a>
          {consent === "change" && <Link href="/chat">Back to the chat</Link>}
        </>
      }
    />
  );
}
