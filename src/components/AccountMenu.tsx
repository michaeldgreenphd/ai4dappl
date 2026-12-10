"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage, type Role, type Schemas } from "@/api/client";
import { homeFor, roleLabel, ROLES } from "@/lib/roles";
import { useRefresh } from "@/lib/refresh";

import styles from "./AccountMenu.module.css";

/* Shows who is signed in. Holds the role switch and the sign-out button. */
export function AccountMenu({ user }: { user: Schemas["UserOut"] }) {
  const router = useRouter();
  const refresh = useRefresh();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function switchRole(role: Role) {
    setError(null);
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/auth/role", { body: { role } });
      if (result.data === undefined) {
        setError(errorMessage(result.error, "The role did not change. Try again."));
        return;
      }
      router.replace(homeFor(result.data.role));
      refresh();
    } catch {
      setError("The role did not change because the backend cannot be reached.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setError(null);
    setBusy(true);
    try {
      await api.POST("/api/v1/auth/logout");
      router.replace("/login");
      refresh();
    } catch {
      setError("Signing out did not work because the backend cannot be reached.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className={styles.account}>
      <summary className={styles.summary}>
        <span className={styles.who}>
          <span className="visually-hidden">Account: </span>
          <span className={styles.name}>{user.username}</span>
          <span className={styles.role}>{roleLabel(user.role)}</span>
        </span>
      </summary>
      <div className={styles.panel}>
        <div className="field">
          <label className="label" htmlFor="account-role">
            Role
          </label>
          <select
            id="account-role"
            className="select"
            value={user.role}
            disabled={busy}
            onChange={(event) => switchRole(event.target.value as Role)}
          >
            {ROLES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        {error !== null && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}
        <button className="button button-secondary" type="button" disabled={busy} onClick={signOut}>
          Sign out
        </button>
      </div>
    </details>
  );
}
