import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { homeFor } from "@/lib/roles";
import { getSession } from "@/lib/session";

/*
 * Sends a user who is not an admin to their own first page. The backend
 * refuses admin routes for other roles; this redirect only avoids showing a
 * page that cannot load its data.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (session.state === "signed_in" && session.user.role !== "admin") {
    redirect(homeFor(session.user.role));
  }
  return children;
}
