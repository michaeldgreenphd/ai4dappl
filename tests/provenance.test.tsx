import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ApiClient } from "@/api/client";
import { agreementScreen } from "@/app/(app)/admin/agreement/screen";
import { resultsScreen } from "@/app/(app)/admin/results/screen";
import { adminOverviewScreen } from "@/app/(app)/admin/screen";
import { DataSource } from "@/components/DataSource";
import { ADMIN_FIXTURES } from "@/demo/fixturesAdmin";

vi.mock("@/lib/demo", () => ({ DEMO_MODE: true }));

describe("synthetic data disclosures", () => {
  it.each([[1, "rule match"], [2, "rule matches"]])("counts %i hits by rule, not message", async (count, unit) => {
    const data = { ...ADMIN_FIXTURES.overview, red_flag_hits_last_7_days: count };
    render(await adminOverviewScreen({ GET: async () => ({ data }) } as unknown as ApiClient));
    expect(screen.getByText(/The red-flag check recorded/)).toHaveTextContent(
      `recorded ${count} ${unit} in live chat in the last 7 days`,
    );
  });

  it("distinguishes records in this browser from bundled downloads", () => {
    const { rerender } = render(<DataSource />);
    expect(screen.getByText("Synthetic demo data")).toBeInTheDocument();
    expect(screen.getByText(/Records in this browser/)).toBeInTheDocument();
    rerender(<DataSource source="export" />);
    expect(screen.getByText(/Bundled records only/)).toBeInTheDocument();
  });

  for (const [name, load] of [
    ["results", resultsScreen],
    ["agreement", agreementScreen],
  ] as const) {
    it(`keeps the source and period with each ${name} table, including collapsed tables`, async () => {
      const get = vi.fn().mockResolvedValue({ data: ADMIN_FIXTURES[name] });
      const api = { GET: get } as unknown as ApiClient;
      const { container } = render(
        await load(api, {
          query: { seed: "1" },
          params: {},
          notFound: () => { throw new Error("Unexpected missing page"); },
        }),
      );
      expect(get).toHaveBeenCalledWith(`/api/v1/admin/${name}`, {
        params: { query: { include_seed: false } },
      });
      expect(screen.queryByRole("link", { name: /seed conversations/ })).not.toBeInTheDocument();
      expect(screen.getByText(/Changes in this browser do not affect the figures/)).toBeVisible();
      const tables = container.querySelectorAll("table");
      expect(tables.length).toBeGreaterThan(0);
      for (const table of tables) {
        const caption = table.querySelector("caption")!;
        expect(within(caption).getByText("Synthetic demo data")).toBeInTheDocument();
        expect(caption).toHaveTextContent("all dates at capture");
      }
    });
  }
});
