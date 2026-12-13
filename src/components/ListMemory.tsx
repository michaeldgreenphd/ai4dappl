"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";

import styles from "./ListMemory.module.css";

const KEY = "afp-list-address";
type ListName = "conversations" | "review";
type Place = { href: string; anchor: string; top: number; left: number };

/* Keep the row and its position in memory for one trip. Only the list URL
 * with its filters and page goes into the tab's storage. */
let place: Place | null = null;

function read(): Record<string, string> {
  try {
    const stored = window.sessionStorage.getItem(KEY);
    return stored === null ? {} : (JSON.parse(stored) ?? {});
  } catch {
    return {};
  }
}

function listAddress(name: ListName, fallback: string): string {
  const stored = read()[name];
  return typeof stored === "string" &&
    (stored === fallback || stored.startsWith(`${fallback}?`)) &&
    !stored.includes("#")
    ? stored
    : fallback;
}

export function RecordLink({
  name,
  id,
  children,
}: {
  name: ListName;
  id: number;
  children: ReactNode;
}) {
  const anchor = `record-${id}`;
  return (
    <Link
      id={anchor}
      className={styles.record}
      href={`/${name}/${id}`}
      onClick={(event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
          return;
        }
        const link = event.currentTarget;
        place = {
          href: listAddress(name, `/${name}`),
          anchor,
          top: link.getBoundingClientRect().top,
          left: link.closest("table")?.parentElement?.scrollLeft ?? 0,
        };
      }}
    >
      {children}
    </Link>
  );
}

/* Keep the link at the same height even if a save moved it to another row.
 * A smaller window or a sticky heading can require a different position. */
function restore(link: HTMLElement, saved: Place | null) {
  link.focus({ preventScroll: true });
  if (!saved) {
    link.scrollIntoView({ block: "center", inline: "nearest" });
    return;
  }
  const table = link.closest("table");
  const area = table?.parentElement;
  if (area) {
    area.scrollLeft = saved.left;
    if (link.getBoundingClientRect().left < area.getBoundingClientRect().left) {
      area.scrollLeft = 0;
    }
  }
  const box = link.getBoundingClientRect();
  const header = table?.tHead?.getBoundingClientRect().height ?? 0;
  const top = Math.max(header, Math.min(saved.top, window.innerHeight - box.height));
  window.scrollBy(0, box.top - top);
}

export function RememberList({ name, href }: { name: ListName; href: string }) {
  const [missing, setMissing] = useState<string | null>(null);
  useEffect(() => {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify({ ...read(), [name]: href }));
    } catch {
      // Without storage the link back leads to the list without its filters.
    }

    const previous = place;
    const hash = window.location.hash.slice(1);
    // TableScroll measures the table before the first paint (useOverflow) and
    // adds its hint then. One frame later the rows have their final position.
    const frame = window.requestAnimationFrame(() => {
      if (previous !== place) return;
      place = null;
      const saved = previous?.href === href ? previous : null;
      const anchor = hash || saved?.anchor;
      if (!anchor || !/^record-\d+$/.test(anchor)) {
        setMissing(null);
        return;
      }
      const link = document.getElementById(anchor);
      setMissing(link ? null : href);
      if (link) restore(link, saved?.anchor === anchor ? saved : null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [name, href]);

  return missing === href ? (
    <p className="notice" role="status">
      The conversation you opened is no longer on this page.
    </p>
  ) : null;
}

const subscribeToNothing = () => () => {};

export function BackLink({
  name,
  fallback,
  children,
}: {
  name: ListName;
  fallback: string;
  children: ReactNode;
}) {
  const href = useSyncExternalStore(
    subscribeToNothing,
    () => listAddress(name, fallback),
    () => fallback,
  );
  // The reviewer's next conversation can differ from the one opened first.
  const id = usePathname()?.match(/^\/(?:conversations|review)\/(\d+)\/?$/)?.[1];
  return <Link href={id ? `${href}#record-${id}` : href}>{children}</Link>;
}
