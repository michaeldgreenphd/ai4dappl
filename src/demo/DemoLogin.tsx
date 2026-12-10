"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { api } from "@/api/client";
import { LoginScreen } from "@/components/LoginScreen";
import { homeFor } from "@/lib/roles";
import { readSession, type Session } from "@/lib/sessionState";

/* The login page of the demo build. A visitor who is signed in goes to the
 * first page of their role, as in the full application. */
export function DemoLogin() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let current = true;
    void readSession(api).then((next) => {
      if (current) {
        setSession(next);
      }
    });
    return () => {
      current = false;
    };
  }, []);

  const home = session?.state === "signed_in" ? homeFor(session.user.role) : null;
  useEffect(() => {
    if (home !== null) {
      router.replace(home);
    }
  }, [router, home]);

  if (session === null || session.state !== "signed_out") {
    return null;
  }
  return <LoginScreen openLogin={session.meta.open_login} />;
}
