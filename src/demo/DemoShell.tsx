"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

import { api } from "@/api/client";
import { AppShell } from "@/components/AppShell";
import { REFRESH_EVENT } from "@/lib/demo";
import { homeFor } from "@/lib/roles";
import { readSession, type Session } from "@/lib/sessionState";

/*
 * The signed-in frame of the demo build. It does in the browser what the
 * layouts of the full application do on the server: it sends a signed-out
 * visitor to the login page and keeps other roles out of the admin pages.
 */
export function DemoShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const next = await readSession(api);
      if (current) {
        setSession(next);
      }
    };
    void load();
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      current = false;
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, []);

  const user = session?.state === "signed_in" ? session.user : null;
  const signedOut = session !== null && user === null;
  const path = pathname.replace(/\/$/, "") || "/";
  const wrongRole = user !== null && path.startsWith("/admin") && user.role !== "admin";
  const atRoot = user !== null && path === "/";
  const target = signedOut ? "/login" : wrongRole || atRoot ? homeFor(user.role) : null;

  useEffect(() => {
    if (target !== null) {
      router.replace(target);
    }
  }, [router, target]);

  if (session === null || user === null || session.state !== "signed_in" || target !== null) {
    return null;
  }
  return (
    <AppShell user={user} openLogin={session.meta.open_login}>
      {children}
    </AppShell>
  );
}
