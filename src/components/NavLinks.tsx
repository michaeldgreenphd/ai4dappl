"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { NavItem } from "@/lib/roles";

import styles from "./AppShell.module.css";

function isCurrent(pathname: string, href: string, items: NavItem[]): boolean {
  if (pathname === href) {
    return true;
  }
  if (!pathname.startsWith(`${href}/`)) {
    return false;
  }
  // A longer match wins: /admin/upload marks "Upload", not "Overview".
  return !items.some(
    (other) =>
      other.href.length > href.length &&
      (pathname === other.href || pathname.startsWith(`${other.href}/`)),
  );
}

export function NavLinks({ items }: { items: NavItem[] }) {
  // The demo build serves every page with a trailing slash.
  const pathname = (usePathname() ?? "").replace(/\/$/, "") || "/";
  return (
    <ul className={styles.navList}>
      {items.map((item) => (
        <li key={item.href}>
          <Link
            className={styles.navLink}
            href={item.href}
            aria-current={isCurrent(pathname, item.href, items) ? "page" : undefined}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
