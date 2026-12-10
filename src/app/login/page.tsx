import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BackendDown } from "@/components/BackendDown";
import { LoginScreen } from "@/components/LoginScreen";
import { homeFor } from "@/lib/roles";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const session = await getSession();
  if (session.state === "backend_unreachable") {
    return <BackendDown />;
  }
  if (session.state === "signed_in") {
    redirect(homeFor(session.user.role));
  }
  return <LoginScreen openLogin={session.meta.open_login} />;
}
