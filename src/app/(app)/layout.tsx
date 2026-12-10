import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppShell } from "@/components/AppShell";
import { BackendDown } from "@/components/BackendDown";
import { getSession } from "@/lib/session";

export default async function SignedInLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (session.state === "backend_unreachable") {
    return <BackendDown />;
  }
  if (session.state === "signed_out") {
    redirect("/login");
  }
  return (
    <AppShell user={session.user} openLogin={session.meta.open_login}>
      {children}
    </AppShell>
  );
}
