import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Role } from "@/api/client";
import { methodScreen } from "@/app/(app)/method/screen";
import { FIXTURES } from "@/demo/fixtures";
import { ASSISTANT_NAME } from "@/lib/brand";
import { navFor } from "@/lib/roles";

import { taxonomy } from "./fixtures";

const mode = vi.hoisted(() => ({ DEMO_MODE: false }));
vi.mock("@/lib/demo", () => mode);

async function show(role: Role, demo = false, live = FIXTURES.taxonomy) {
  mode.DEMO_MODE = demo;
  const GET = vi.fn()
    .mockResolvedValueOnce({ data: { role, username: "synthetic-user" } })
    .mockResolvedValueOnce({ data: live });
  render(await methodScreen({ GET } as never));
  return GET;
}

describe("method", () => {
  it.each(["tester", "clinician", "admin"] as const)("is on the %s menu without naming a model or user", async (role) => {
    expect(navFor(role)).toContainEqual(expect.objectContaining({ href: "/method", label: "Method" }));
    const GET = await show(role);
    const page = screen.getByRole("article");
    expect(page).not.toHaveTextContent(ASSISTANT_NAME);
    expect(page).not.toHaveTextContent("synthetic-user");
    expect(page).toHaveTextContent(/Over-trusting/);
    expect(page).toHaveTextContent(/Under-trusting/);
    expect(page).toHaveTextContent(/withdraw either permission/);
    expect(page).toHaveTextContent(/undefined/);
    expect(page).toHaveTextContent(/fixed pair/);
    expect(page).toHaveTextContent(/fixed example/);
    expect(screen.queryByText("Synthetic demo data")).toBeNull();
    if (role === "tester") {
      expect(GET).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("link", { name: /taxonomy/ })).toBeNull();
    } else {
      expect(GET).toHaveBeenNthCalledWith(2, "/api/v1/taxonomy");
      expect(page).toHaveTextContent("A3 Wrong venue");
      expect(page).toHaveTextContent("B1 Narrator reliability misjudged");
      expect(screen.getByRole("link", { name: /taxonomy/ })).toHaveAttribute("href", "/taxonomy");
    }
  });

  it("uses the current codes, names and directions without filling in a missing category", async () => {
    await show("clinician", false, { ...taxonomy, version: "0.2" });
    expect(screen.getByRole("article")).toHaveTextContent("taxonomy version 0.2");
    expect(screen.getByRole("article")).toHaveTextContent("A3 Wrong level of care");
    expect(screen.getByRole("article")).toHaveTextContent("Over-triage or Under-triage");
    expect(screen.getByRole("article")).not.toHaveTextContent("B1");
  });

  it("retains the method and a retry instruction if taxonomy cannot load", async () => {
    const GET = vi.fn().mockResolvedValueOnce({ data: { role: "admin" } }).mockRejectedValueOnce(new Error());
    render(await methodScreen({ GET } as never));
    expect(screen.getByRole("status")).toHaveTextContent("Reload the page");
    expect(screen.getByRole("article")).toHaveTextContent("Cohen’s kappa");
    expect(screen.queryByRole("link", { name: /taxonomy/ })).toBeNull();
  });

  it("labels the demo and connects the stages to sections in reading order", async () => {
    await show("admin", true);
    const diagram = screen.getByRole("figure");
    expect(diagram).toHaveTextContent("Synthetic demo data");
    const links = within(diagram).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#selection", "#labels", "#agreement"]);
    for (const link of links) {
      const target = document.querySelector(link.getAttribute("href")!);
      expect(target).toHaveAttribute("tabindex", "-1");
    }
  });
});
