import styles from "@/app/login/page.module.css";

import { LoginForm } from "./LoginForm";
import { OpenLoginBanner } from "./OpenLoginBanner";
import { Wordmark } from "./Wordmark";

/* The login page: the product name, one sentence on its purpose, the form. */
export function LoginScreen({ openLogin }: { openLogin: boolean }) {
  return (
    <>
      {openLogin && <OpenLoginBanner />}
      <main className={styles.page}>
        <h1>
          <Wordmark />
        </h1>
        <p className={styles.purpose}>
          A research tool for studying how AI chatbots answer health questions.
        </p>
        <LoginForm showRolePicker={openLogin} />
      </main>
    </>
  );
}
