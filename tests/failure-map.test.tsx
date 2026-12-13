import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { FailureMap } from "@/app/(app)/admin/agreement/FailureMap";
import { ADMIN_FIXTURES } from "@/demo/fixturesAdmin";

vi.mock("@/lib/demo", () => ({ DEMO_MODE: true }));

const data = ADMIN_FIXTURES.agreement;

it("keeps every category, including zero counts and sparse pairs, on the paired denominator", () => {
  render(<FailureMap data={data} />);
  const figures = screen.getAllByRole("figure");
  expect(figures).toHaveLength(20);
  for (const row of data.categories.filter((item) => /^[AB]\d+$/.test(item.key))) {
    const panel = screen.getByRole("figure", { name: new RegExp("^" + row.key + " ") });
    expect(panel).toHaveTextContent(row.name);
    expect(panel).toHaveTextContent(`${row.n - row.neither} of ${row.n} labeled`);
    expect(panel).toHaveTextContent(`n = ${row.n}`);
    expect(within(panel).getByText("Synthetic demo data")).toBeVisible();
    expect(panel).toHaveTextContent(/Too few|No interval/);
  }
});

it("uses the server bounds, including a zero limit, and never invents the other limit", () => {
  const row = { ...data.categories[3]!, kappa: 0.4, kappa_low: 0, kappa_high: 0.81, interval_note: "" };
  const { rerender } = render(<FailureMap data={{ ...data, categories: [row] }} />);
  expect(screen.getByText("95% CI 0.00 to 0.81")).toBeInTheDocument();
  rerender(<FailureMap data={{ ...data, categories: [{ ...row, kappa_high: null }] }} />);
  expect(screen.getByText("No interval supplied.")).toBeInTheDocument();
});

it("preserves the bundled disclosure even if a seed flag is present", () => {
  render(<FailureMap data={{ ...data, include_seed: true }} />);
  expect(screen.getAllByText("Synthetic demo data")).toHaveLength(20);
  expect(screen.queryByText(/Seed records excluded/)).not.toBeInTheDocument();
});
