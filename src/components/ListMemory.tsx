"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";

const KEY = "afp-list-address";

function read(): Record<string, string> {
  try {
    const stored = window.sessionStorage.getItem(KEY);
    return stored === null ? {} : (JSON.parse(stored) as Record<string, string>);
  } catch {
    return {};
  }
}

/*
 * Remembers the address of a list with its filters for this browser tab, so
 * that the link back from a record returns to the same view of the list.
 * The stored value is an address inside this app. It holds no record data.
 */
export function RememberList({ name, href }: { name: string; href: string }) {
  useEffect(() => {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify({ ...read(), [name]: href }));
    } catch {
      // Without storage the link back leads to the list without its filters.
    }
  }, [name, href]);
  return null;
}

/* The stored address does not change while a record page is open. */
const subscribeToNothing = () => () => {};

/* The link back to a list. It leads to the view that RememberList stored. */
export function BackLink({
  name,
  fallback,
  children,
}: {
  name: string;
  fallback: string;
  children: ReactNode;
}) {
  // The stored address is read in the browser only. The server, and the first
  // render in the browser, use the list without its filters.
  const href = useSyncExternalStore(
    subscribeToNothing,
    () => {
      const stored = read()[name];
      // Only an address inside this list is used.
      return typeof stored === "string" && stored.startsWith(fallback) ? stored : fallback;
    },
    () => fallback,
  );
  return <Link href={href}>{children}</Link>;
}
