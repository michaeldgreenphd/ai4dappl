import type { Metadata } from "next";
import Link from "next/link";

import { serverApi } from "@/api/server";
import { ConsentForm } from "@/components/ConsentForm";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Consent" };

export default async function ConsentPage() {
  const api = await serverApi();
  const consent = await api.GET("/api/v1/consent/current");
  if (consent.data === undefined) {
    return (
      <>
        <PageHeader title="Which uses of your conversations do you allow?" />
        <p className="notice notice-error" role="alert">
          The consent text could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Which uses of your conversations do you allow?"
        lead={
          <>
            {consent.data.document.intro} <Link href="/chat">Back to the chat</Link>
          </>
        }
      />
      <ConsentForm status={consent.data} mode="change" />
    </>
  );
}
