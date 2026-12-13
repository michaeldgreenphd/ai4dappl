"use client";

import type { MouseEvent, ReactNode } from "react";

import { backendFetch } from "@/api/client";
import { DEMO_MODE } from "@/lib/demo";
import { downloadHref } from "@/lib/exports";

/*
 * The download link of an export file. In the full application the browser
 * fetches the file from the backend. The demo build has no backend, so the
 * link asks the mock backend for the file and saves it from memory.
 */
export function ExportDownloadLink({
  jobId,
  label,
  children,
}: {
  jobId: number;
  label?: string;
  children: ReactNode;
}) {
  async function saveFromMemory(event: MouseEvent<HTMLAnchorElement>) {
    if (!DEMO_MODE) {
      return;
    }
    event.preventDefault();
    const response = await backendFetch(downloadHref(jobId));
    if (!response.ok) {
      return;
    }
    const disposition = response.headers.get("content-disposition") ?? "";
    const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? `synthetic-demo-export-${jobId}.jsonl`;
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <a href={downloadHref(jobId)} download aria-label={label} onClick={saveFromMemory}>
      {children}
    </a>
  );
}
