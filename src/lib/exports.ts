/*
 * The address of the file of an export. The link goes through the proxy route
 * of this app, so the session cookie is sent with it.
 *
 * This helper lives outside the form component, because a server component
 * cannot call a function that a client component exports.
 */
export function downloadHref(jobId: number): string {
  return `/api/v1/admin/exports/${jobId}/download`;
}
