import Link from "next/link";

import { PageHeader } from "./PageHeader";

/* A refusal does not tell a tester whether the record exists. */
export function ReviewPermission() {
  return (
    <PageHeader
      title="Who can use this page?"
      lead="Only clinicians and admins can use this page. Your Tester role gives you access to chat."
      actions={<Link href="/chat">Go to chat</Link>}
    />
  );
}
