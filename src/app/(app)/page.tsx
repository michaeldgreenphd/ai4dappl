import { redirect } from "next/navigation";

import { homeFor } from "@/lib/roles";
import { getSession } from "@/lib/session";

/* The root address sends each role to its first page. */
export default async function Home() {
  const session = await getSession();
  if (session.state === "signed_in") {
    redirect(homeFor(session.user.role));
  }
  redirect("/login");
}
