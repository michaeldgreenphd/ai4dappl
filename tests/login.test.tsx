import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginForm } from "@/components/LoginForm";

const replace = vi.fn();
const refresh = vi.fn();
const post = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

vi.mock("@/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/api/client")>();
  return { ...original, api: { POST: (...args: unknown[]) => post(...args) } };
});

beforeEach(() => {
  replace.mockReset();
  refresh.mockReset();
  post.mockReset();
});

describe("login form", () => {
  it("shows a username field, a password field, one button and the role picker", () => {
    render(<LoginForm showRolePicker />);

    expect(screen.getByLabelText("Username")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();

    const roles = screen.getAllByRole("radio");
    expect(roles.map((role) => (role as HTMLInputElement).value)).toEqual([
      "admin",
      "clinician",
      "tester",
    ]);
    expect(screen.getByRole("radio", { name: "Admin" })).toBeChecked();
  });

  it("places the role picker after the button", () => {
    render(<LoginForm showRolePicker />);
    const button = screen.getByRole("button", { name: "Sign in" });
    const picker = screen.getByRole("group", { name: "Sign in as" });
    expect(
      button.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("hides the role picker when the backend is not in open login mode", () => {
    render(<LoginForm showRolePicker={false} />);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("signs in as an admin by default and opens the admin overview", async () => {
    post.mockResolvedValue({ data: { id: 1, username: "dana", role: "admin" } });
    const user = userEvent.setup();
    render(<LoginForm showRolePicker />);

    await user.type(screen.getByLabelText("Username"), "dana");
    await user.type(screen.getByLabelText("Password"), "anything");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(post).toHaveBeenCalledWith("/api/v1/auth/login", {
      body: { username: "dana", password: "anything", role: "admin" },
    });
    expect(replace).toHaveBeenCalledWith("/admin");
  });

  it("sends the chosen role and opens that role's first page", async () => {
    post.mockResolvedValue({ data: { id: 2, username: "lee", role: "clinician" } });
    const user = userEvent.setup();
    render(<LoginForm showRolePicker />);

    await user.type(screen.getByLabelText("Username"), "lee");
    await user.type(screen.getByLabelText("Password"), "anything");
    await user.click(screen.getByRole("radio", { name: "Clinician" }));
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(post).toHaveBeenCalledWith("/api/v1/auth/login", {
      body: { username: "lee", password: "anything", role: "clinician" },
    });
    expect(replace).toHaveBeenCalledWith("/review");
  });

  it("shows the message from the backend when the login is refused", async () => {
    post.mockResolvedValue({
      error: { detail: "Enter a username and a password to sign in." },
      response: { status: 401 },
    });
    const user = userEvent.setup();
    render(<LoginForm showRolePicker />);

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Enter a username and a password to sign in.",
    );
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(screen.getByLabelText("Username")).toHaveAccessibleDescription("Check your username.");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Check your password.");
    expect(screen.getByRole("link", { name: "Check your password." })).toHaveAttribute("href", "#password");
    expect(replace).not.toHaveBeenCalled();
  });

  it("distinguishes a service failure from a refused login and retains the entered values", async () => {
    post.mockRejectedValueOnce(new Error("unavailable"));
    render(<LoginForm showRolePicker={false} />);
    await userEvent.type(screen.getByLabelText("Username"), "synthetic");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveFocus();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByLabelText("Username")).toHaveValue("synthetic");
    expect(screen.getByLabelText("Username")).not.toBeInvalid();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });
});
