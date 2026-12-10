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

/* `about` is the one-line description shown on the admin overview. */
export type NavItem = { href: string; label: string; about?: string };

const ADMIN_NAV: NavItem[] = [{ href: "/admin", label: "Overview" }];
const CLINICIAN_NAV: NavItem[] = [{ href: "/review", label: "Review" }];
const TESTER_NAV: NavItem[] = [{ href: "/chat", label: "Chat" }];

export function navFor(role: Role): NavItem[] {
  if (role === "admin") {
    return ADMIN_NAV;
  }
  if (role === "clinician") {
    return CLINICIAN_NAV;
  }
  return TESTER_NAV;
}
