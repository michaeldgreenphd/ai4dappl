"use client";

import { useRouter } from "next/navigation";

import { resetDemoData } from "@/demo/keys";
import { REFRESH_EVENT } from "@/lib/demo";

import styles from "./OpenLoginBanner.module.css";

/* The line at the top of every page of the demo build. */
export function DemoBanner() {
  const router = useRouter();

  function reset() {
    const sure = window.confirm(
      "Delete every change that you made in this demo? The bundled synthetic data comes back.",
    );
    if (sure) {
      // The reset also signs the visitor out, because the session is part of
      // the stored data.
      resetDemoData();
      router.replace("/login");
      window.dispatchEvent(new Event(REFRESH_EVENT));
    }
  }

  return (
    <header className={`${styles.banner} ${styles.demo}`} aria-label="Demo information">
      <p>
        <strong>Demo: synthetic data only.</strong> Demo login: anyone can sign in. Your changes
        stay in this browser.
      </p>
      <button type="button" className="button-plain" onClick={reset}>
        Reset demo data
      </button>
    </header>
  );
}
