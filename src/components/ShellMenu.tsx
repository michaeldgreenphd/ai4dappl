"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";

import styles from "./AppShell.module.css";

/*
 * Holds the navigation and the account menu. On a wide screen both are always
 * shown and the button is hidden. On a narrow screen the button opens and
 * closes them, so that the page content starts near the top of the screen.
 */
export function ShellMenu({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  // The menu is open only on the page where it was opened. A click on a link
  // changes the page, and that closes the menu.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;

  return (
    <>
      <button
        type="button"
        className={`button button-secondary ${styles.menuButton}`}
        aria-expanded={open}
        aria-controls="shell-menu"
        onClick={() => setOpenedOn(open ? null : pathname)}
      >
        Menu
      </button>
      <div id="shell-menu" className={styles.menu} data-open={open ? "true" : "false"}>
        {children}
      </div>
    </>
  );
}
