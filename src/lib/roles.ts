/* Role names, the page each role lands on, and the navigation for each role. */
import type { Role } from "@/api/client";

export const ROLES: { value: Role; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "clinician", label: "Clinician" },
  { value: "tester", label: "Tester" },
];

export function roleLabel(role: Role): string {
  return ROLES.find((item) => item.value === role)?.label ?? role;
}

export function homeFor(role: Role): string {
  if (role === "admin") {
    return "/admin";
  }
  if (role === "clinician") {
    return "/review";
  }
  return "/chat";
}

/*
 * `group` names the task that a page belongs to. The sidebar shows the pages
 * of one group together, under the name of the group.
 */
export type NavItem = { href: string; label: string; group?: string };

const METHOD = { href: "/method", label: "Method" };

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/upload", label: "Upload", group: "Collect" },
  { href: "/chat", label: "Chat", group: "Collect" },
  { href: "/conversations", label: "Conversations", group: "Label and review" },
  { href: "/review", label: "Review", group: "Label and review" },
  { href: "/admin/results", label: "Results", group: "Analyze" },
  { href: "/admin/agreement", label: "Agreement", group: "Analyze" },
  { href: "/admin/export", label: "Export", group: "Analyze" },
  { href: "/admin/taxonomy", label: "Taxonomy", group: "Settings" },
  { href: "/admin/models", label: "Models", group: "Settings" },
  { href: "/admin/safety", label: "Safety", group: "Settings" },
  METHOD,
];
const CLINICIAN_NAV: NavItem[] = [
  { href: "/review", label: "Review" },
  { href: "/conversations", label: "Conversations" },
  { href: "/taxonomy", label: "Taxonomy" },
  METHOD,
];
const TESTER_NAV: NavItem[] = [{ href: "/chat", label: "Chat" }, METHOD];

export function navFor(role: Role): NavItem[] {
  if (role === "admin") {
    return ADMIN_NAV;
  }
  if (role === "clinician") {
    return CLINICIAN_NAV;
  }
  return TESTER_NAV;
}
