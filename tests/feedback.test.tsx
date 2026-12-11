import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AddModelForm, ModelRotation } from "@/components/ModelRotation";
import { ProposeForm } from "@/components/ProposeForm";
import { SystemPromptForm } from "@/components/SystemPromptForm";
import { ADMIN_FIXTURES } from "@/demo/fixturesAdmin";

const post = vi.fn();
const patch = vi.fn();
vi.mock("@/api/client", async (original) => ({
  ...(await original<typeof import("@/api/client")>()),
  api: { POST: (...args: unknown[]) => post(...args), PATCH: (...args: unknown[]) => patch(...args) },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

beforeEach(() => {
  post.mockReset();
  patch.mockReset();
});

describe("form feedback", () => {
  it("links multiple server errors, including a nested field, without displaying the submitted input", async () => {
    post.mockResolvedValueOnce({
      response: { status: 422 },
      error: { detail: [
        { loc: ["body", "name"], msg: "Use a longer name.", input: "synthetic-input" },
        { loc: ["body", "directions", 1, "label"], msg: "Enter a name for this direction." },
        { loc: ["body", "other"], msg: "Another message." },
      ] },
    });
    render(<ProposeForm conversationId={null} layers={[{ code: "A", name: "Layer A" }]} />);
    await userEvent.type(screen.getByLabelText("Name"), "xx");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Send the proposal" }));
    expect(post).toHaveBeenCalledTimes(1);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveFocus();
    expect(alert).not.toHaveTextContent("synthetic-input");
    expect(alert).toHaveTextContent("Another message.");
    expect(within(alert).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "#proposal-name", "#direction-label-1",
    ]);
    expect(screen.getByLabelText("Name")).toHaveValue("xx");
    expect(screen.getByLabelText("Name 2")).toHaveAccessibleDescription(/Enter a name/);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps a service error separate from field validation", async () => {
    post.mockResolvedValueOnce({
      response: { status: 503 },
      error: { detail: [{ loc: ["body", "name"], msg: "Service unavailable." }] },
    });
    render(<ProposeForm conversationId={null} layers={[{ code: "A", name: "Layer A" }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Send the proposal" }));
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByLabelText("Name")).not.toBeInvalid();
  });

  it("lists the required fields for a model that the browser blocked", async () => {
    render(<AddModelForm />);
    await userEvent.click(screen.getByRole("button", { name: "Add the model" }));
    const summary = screen.getByRole("alert");
    expect(summary).toHaveFocus();
    expect(within(summary).getAllByRole("link")).toHaveLength(2);
    expect(screen.getByLabelText("Name on this page")).toHaveAccessibleDescription(/Only admins see this name. Name on this page./);
    expect(post).not.toHaveBeenCalled();
  });

  it("points to the weight in the edited row and retains the entry", async () => {
    render(<ModelRotation models={ADMIN_FIXTURES.models} />);
    const weight = screen.getAllByLabelText(/^Weight of /)[0]!;
    await userEvent.clear(weight);
    await userEvent.type(weight, "invalid");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(screen.getByRole("link")).toHaveAttribute("href", `#${weight.id}`);
    expect(weight).toHaveAccessibleDescription(/Enter a number/);
    expect(weight).toHaveValue("invalid");
    expect(patch).not.toHaveBeenCalled();
  });

  it("links the browser's invalid note without editing or submitting the system prompt", () => {
    const current = ADMIN_FIXTURES.systemPrompts[0]!.text;
    render(<SystemPromptForm current={current} />);
    const note = screen.getByLabelText("What changed and why");
    fireEvent.invalid(note);
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(screen.getByRole("link")).toHaveAttribute("href", "#prompt-note");
    expect(note).toHaveAccessibleDescription(/What changed and why/);
    expect(screen.getByLabelText("Text of the new version")).toHaveValue(current);
    expect(screen.getByRole("button", { name: "Save as a new version" })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });
});
