import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DemoBanner } from "@/components/DemoBanner";
import { OpenLoginBanner } from "@/components/OpenLoginBanner";
import { STORAGE_KEY } from "@/demo/keys";
import { REFRESH_EVENT } from "@/lib/demo";

const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

beforeEach(() => {
  replace.mockReset();
  window.localStorage.setItem(STORAGE_KEY, '{"synthetic":true}');
});

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("demo banner", () => {
  it("says that the data is synthetic and that anyone can sign in", () => {
    render(<DemoBanner />);
    expect(screen.getByRole("banner", { name: "Demo information" })).toBeInTheDocument();
    expect(screen.getByText("Demo: synthetic data only.")).toBeInTheDocument();
    expect(screen.getByText(/Demo login: anyone can sign in\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset demo data" })).toBeInTheDocument();
  });

  it("deletes the stored changes and returns to the login page after a confirmation", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const refreshed = vi.fn();
    window.addEventListener(REFRESH_EVENT, refreshed);
    render(<DemoBanner />);

    await userEvent.click(screen.getByRole("button", { name: "Reset demo data" }));

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(replace).toHaveBeenCalledWith("/login");
    expect(refreshed).toHaveBeenCalledTimes(1);
    window.removeEventListener(REFRESH_EVENT, refreshed);
  });

  it("keeps the stored changes when the visitor cancels", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<DemoBanner />);

    await userEvent.click(screen.getByRole("button", { name: "Reset demo data" }));

    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('{"synthetic":true}');
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("open login banner in the full application", () => {
  it("stays the one quiet line, without the demo note", () => {
    render(<OpenLoginBanner />);
    expect(screen.getByRole("banner", { name: "Login mode" })).toBeInTheDocument();
    expect(screen.getByText("Demo login: anyone can sign in.")).toBeInTheDocument();
    expect(screen.queryByText(/synthetic data only/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
