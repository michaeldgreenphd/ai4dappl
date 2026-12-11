import type { ReactNode } from "react";

import type { Schemas } from "@/api/client";
import { navFor } from "@/lib/roles";

import { AccountMenu } from "./AccountMenu";
import styles from "./AppShell.module.css";
import { NavLinks } from "./NavLinks";
import { OpenLoginBanner } from "./OpenLoginBanner";
import { ShellMenu } from "./ShellMenu";
import { Wordmark } from "./Wordmark";

/* The frame around every signed-in page: navigation, account menu, banner. */
export function AppShell({
  user,
  openLogin,
  children,
}: {
  user: Schemas["UserOut"];
  openLogin: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#main">
        Skip to the page content
      </a>
      <aside className={styles.sidebar}>
        <p className={styles.product}>
          <Wordmark />
        </p>
        <ShellMenu>
          <nav aria-label="Main">
            <NavLinks items={navFor(user.role)} />
          </nav>
          <AccountMenu user={user} />
        </ShellMenu>
      </aside>
      <div className={styles.main}>
        {openLogin && <OpenLoginBanner />}
        <main id="main" className={styles.content}>
          {children}
        </main>
      </div>
    </div>
  );
}
