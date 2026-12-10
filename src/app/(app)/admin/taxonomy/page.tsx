import type { Metadata } from "next";
import Link from "next/link";

import { serverApi } from "@/api/server";
import { DownloadYaml } from "@/components/DownloadYaml";
import { PageHeader } from "@/components/PageHeader";
import { ProposalQueue } from "@/components/ProposalQueue";
import { dateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Taxonomy" };

const STATUS: Record<string, string> = { live: "Live", draft: "Draft", archived: "Archived" };

export default async function AdminTaxonomyPage() {
  const api = await serverApi();
  const [versions, pending] = await Promise.all([
    api.GET("/api/v1/admin/taxonomy"),
    api.GET("/api/v1/admin/proposals", { params: { query: { status_filter: "pending" } } }),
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
            Accepting a proposal adds it to a draft version. The live taxonomy changes only when
            you publish the draft. <Link href="/taxonomy">Read the live taxonomy</Link>
          </>
        }
      />
      <ProposalQueue pending={pending.data} versions={versions.data} />

      <section className="stack section" aria-labelledby="versions">
        <h2 id="versions">Versions</h2>
        <table className="table">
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
                <td>{version.version}</td>
                <td>{STATUS[version.status] ?? version.status}</td>
                <td className="num">{version.category_count}</td>
                <td className="num">{version.label_count}</td>
                <td>{dateTime(version.published_at)}</td>
                <td>
                  <DownloadYaml version={version.version} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">
          A version that was made from proposals has no seed file in the backend repo yet.
          Download it and commit it there as taxonomy/v&lt;version&gt;.yaml.
        </p>
      </section>
    </>
  );
}
