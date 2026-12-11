import Link from "next/link";
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";
import { DownloadYaml } from "@/components/DownloadYaml";
import { PageHeader } from "@/components/PageHeader";
import { ProposalQueue } from "@/components/ProposalQueue";
import { DataSource, TableCaption } from "@/components/DataSource";
import { TableScroll } from "@/components/TableScroll";
import { dateTime, plural } from "@/lib/format";

const STATUS: Record<string, string> = {
  live: "Live",
  draft: "Draft",
  archived: "Archived",
};

export async function adminTaxonomyScreen(api: ApiClient): Promise<ReactNode> {
  const [versions, pending] = await Promise.all([
    api.GET("/api/v1/admin/taxonomy"),
    api.GET("/api/v1/admin/proposals", {
      params: { query: { status_filter: "pending" } },
    }),
  ]);
  if (versions.data === undefined || pending.data === undefined) {
    return (
      <>
        <PageHeader title="Which category proposals need a decision?" />
        <p className="notice notice-error" role="alert">
          The taxonomy could not be loaded. Reload the page to try again.
        </p>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Which category proposals need a decision?"
        lead={
          <>
            <DataSource />
            {pending.data.length} {plural(pending.data.length, "proposal is", "proposals are")}{" "}
            waiting. Accepting a proposal adds it to a draft version. The live taxonomy changes only
            when you publish the draft. <Link href="/taxonomy">Read the live taxonomy</Link>
          </>
        }
      />
      <ProposalQueue pending={pending.data} versions={versions.data} />

      <section className="stack section" aria-labelledby="versions">
        <h2 id="versions">Versions</h2>
        <TableScroll label="Taxonomy versions" wide>
          <table className="table">
            <TableCaption>
              {versions.data.versions.length}{" "}
              {plural(versions.data.versions.length, "version", "versions")}. A version that was
              made from proposals has no seed file in the backend repo yet. Download it and commit
              it there as taxonomy/v&lt;version&gt;.yaml.
            </TableCaption>
            <thead>
              <tr>
                <th scope="col">Version</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">
                  Categories
                </th>
                <th scope="col" className="num">
                  Labels that use it
                </th>
                <th scope="col">Published</th>
                <th scope="col">Seed file</th>
              </tr>
            </thead>
            <tbody>
              {versions.data.versions.map((version) => (
                <tr key={version.version}>
                  <th scope="row">{version.version}</th>
                  <td>{STATUS[version.status] ?? version.status}</td>
                  <td className="num">{version.category_count}</td>
                  <td className="num">{version.label_count}</td>
                  <td className="numeric">
                    {dateTime(version.published_at) || (
                      <span className="absent">Not published</span>
                    )}
                  </td>
                  <td>
                    <DownloadYaml version={version.version} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </section>
    </>
  );
}
