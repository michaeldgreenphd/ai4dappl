import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BackendDown } from "@/components/BackendDown";
import { LoginForm } from "@/components/LoginForm";
import { OpenLoginBanner } from "@/components/OpenLoginBanner";
import { homeFor } from "@/lib/roles";
import { getSession } from "@/lib/session";

import styles from "./page.module.css";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const session = await getSession();
  if (session.state === "backend_unreachable") {
    return <BackendDown />;
  }
  if (session.state === "signed_in") {
    redirect(homeFor(session.user.role));
  }
  const openLogin = session.meta.open_login;

  return (
    <>
      {openLogin && <OpenLoginBanner />}
      <main className={styles.page}>
        <h1 className={styles.name}>AI for People</h1>
        <p className={styles.purpose}>
          A research tool for studying how AI chatbots answer health questions.
        </p>
        <LoginForm showRolePicker={openLogin} />
      </main>
    </>
  );
}
