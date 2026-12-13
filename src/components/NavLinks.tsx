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

/* Items in a row with the same group become one section; the rest stand alone. */
function sections(items: NavItem[]): { group?: string; items: NavItem[] }[] {
  const result: { group?: string; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = result.at(-1);
    if (item.group !== undefined && last?.group === item.group) {
      last.items.push(item);
    } else {
      result.push({ group: item.group, items: [item] });
    }
  }
  return result;
}

export function NavLinks({ items }: { items: NavItem[] }) {
  // The demo build serves every page with a trailing slash.
  const pathname = (usePathname() ?? "").replace(/\/$/, "") || "/";
  const link = (item: NavItem) => (
    <li key={item.href}>
      <Link
        className={styles.navLink}
        href={item.href}
        aria-current={isCurrent(pathname, item.href, items) ? "page" : undefined}
      >
        {item.label}
      </Link>
    </li>
  );
  return (
    <ul className={styles.navList}>
      {sections(items).map((section) => {
        if (section.group === undefined) {
          return section.items.map(link);
        }
        const id = `nav-${section.group.toLowerCase().replace(/[^a-z]+/g, "-")}`;
        return (
          <li key={id} className={styles.navGroup}>
            <span id={id} className={styles.navGroupName}>
              {section.group}
            </span>
            <ul className={styles.navList} aria-labelledby={id}>
              {section.items.map(link)}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
