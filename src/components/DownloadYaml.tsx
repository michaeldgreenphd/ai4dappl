"use client";

import { useState } from "react";

import { api, errorMessage } from "@/api/client";

/* Downloads a taxonomy version in the format of the backend's seed files. */
export function DownloadYaml({ version }: { version: string }) {
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setError(null);
    try {
      const result = await api.GET("/api/v1/admin/taxonomy/versions/{version}/yaml", {
        params: { path: { version } },
      });
      if (result.data === undefined) {
        setError(errorMessage(result.error, "The file could not be made."));
        return;
      }
      const url = URL.createObjectURL(new Blob([result.data.yaml], { type: "text/yaml" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = result.data.file_name;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("The backend cannot be reached.");
    }
  }

  return (
    <>
      <button type="button" className="button-plain" onClick={download}>
        Download v{version}.yaml
      </button>
      {error !== null && (
        <span role="alert" className="small">
          {" "}
          {error}
        </span>
      )}
    </>
  );
}
