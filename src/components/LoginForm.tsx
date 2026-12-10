"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { api, errorMessage, type Role } from "@/api/client";
import { homeFor, ROLES } from "@/lib/roles";
import { useRefresh } from "@/lib/refresh";

import styles from "./LoginForm.module.css";

/*
 * Username, password, one button and, in open login mode, a small role picker
 * below the button. The backend decides whether the login succeeds.
 */
export function LoginForm({ showRolePicker }: { showRolePicker: boolean }) {
  const router = useRouter();
  const refresh = useRefresh();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("admin");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/auth/login", {
        body: { username, password, role: showRolePicker ? role : null },
      });
      if (result.data === undefined) {
        setError(errorMessage(result.error, "The login did not work. Try again."));
        return;
      }
      router.replace(homeFor(result.data.role));
      refresh();
    } catch {
      setError("The login did not work because the backend cannot be reached.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className="field">
        <label className="label" htmlFor="username">
          Username
        </label>
        <input
          id="username"
          className="input"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          className="input"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      {error !== null && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <button className={`button ${styles.submit}`} type="submit" disabled={busy}>
        {busy ? "Signing in" : "Sign in"}
      </button>
      {showRolePicker && (
        <fieldset className={styles.roles}>
          <legend className={styles.rolesLegend}>Sign in as</legend>
          {ROLES.map((item) => (
            <label key={item.value} className={styles.role}>
              <input
                type="radio"
                name="role"
                value={item.value}
                checked={role === item.value}
                onChange={() => setRole(item.value)}
              />
              {item.label}
            </label>
          ))}
        </fieldset>
      )}
    </form>
  );
}
