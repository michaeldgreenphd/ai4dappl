import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { ChatHeader } from "@/components/ChatHeader";
import { ConsentForm } from "@/components/ConsentForm";

export async function consentScreen(api: ApiClient): Promise<ReactNode> {
  const consent = await api.GET("/api/v1/consent/current");
  if (consent.data === undefined) {
    return (
      <>
        <ChatHeader title="Which uses of your conversations do you allow?" />
        <p className="notice notice-error" role="alert">
          The consent text could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }
  return (
    <>
      <ChatHeader title="Which uses of your conversations do you allow?" consent="change" />
      <ConsentForm key={consent.data.document.version} status={consent.data} mode="change" />
    </>
  );
}
