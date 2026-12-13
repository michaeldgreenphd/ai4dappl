/* Role names, the page each role lands on, and the navigation for each role. */
import type { Role } from "@/api/client";

import { ASSISTANT_NAME } from "./brand";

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

const METHOD = { href: "/method", label: "Method" };

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/upload", label: "Upload", about: "Add conversations from a transcript." },
  { href: "/conversations", label: "Conversations", about: "Label conversations." },
  { href: "/review", label: "Review", about: "Grade conversations without seeing the model." },
  { href: "/admin/results", label: "Results", about: "See where the models fail." },
  { href: "/admin/agreement", label: "Agreement", about: "See how often two reviewers agree." },
  { href: "/admin/export", label: "Export", about: "Create and download a dataset." },
  { href: "/admin/taxonomy", label: "Taxonomy", about: "Decide on proposals and versions." },
  { href: "/admin/models", label: "Models", about: "Set which models answer chat messages." },
  { href: "/admin/safety", label: "Safety", about: "See red-flag hits and the system prompt." },
  {
    href: "/chat",
    label: "Chat",
    about: `Ask ${ASSISTANT_NAME} a health question as a tester would.`,
  },
  { ...METHOD, about: "See how conversations enter review and how labels become agreement figures." },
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
