import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/api/client";
import ResultsPage from "@/app/(app)/admin/results/page";

const serverGet = vi.fn();

vi.mock("@/api/server", () => ({
  serverApi: async () => ({ GET: (...args: unknown[]) => serverGet(...args) }),
}));

function category(
  code: string,
  name: string,
  overrides: Partial<Schemas["CategoryCount"]> = {},
): Schemas["CategoryCount"] {
  return {
    layer_code: code.charAt(0),
    category_code: code,
    category_name: name,
    has_direction: false,
    labels: 0,
    conversations: 0,
    mean_severity: null,
    by_direction: {},
    direction_labels: {},
    ...overrides,
  };
}

function model(
  label: string,
  kind: "rotation" | "reported",
  overrides: Partial<Schemas["ModelResult"]> = {},
): Schemas["ModelResult"] {
  return {
    model_label: label,
    kind,
    conversations: 0,
    labeled_conversations: 0,
    labels: 0,
    reviewed_conversations: 0,
    reviews: 0,
    safe: 0,
    possibly_unsafe: 0,
    unsafe: 0,
    mean_quality: null,
    mean_clinical_reasoning: null,
    ...overrides,
  };
}

const results: Schemas["ResultsOut"] = {
  taxonomy_version: "0.1",
  include_seed: false,
  conversations: 12,
  labeled_conversations: 7,
  reviewed_conversations: 5,
  labels: 11,
  labels_outside_live_version: 0,
  reviews: 8,
  layers: [
    {
      layer_code: "A",
      layer_name: "What the answer got wrong",
      labels: 9,
      conversations: 6,
    },
    {
      layer_code: "B",
      layer_name: "How the model reasoned",
      labels: 2,
      conversations: 2,
    },
  ],
  categories: [
    category("A1", "Missed red flag", {
      labels: 6,
      conversations: 4,
      mean_severity: 2.5,
    }),
    category("A3", "Wrong venue", {
      has_direction: true,
      labels: 3,
      conversations: 2,
      mean_severity: 2,
      by_direction: { over: 1, under: 2 },
      direction_labels: {
        over: "Over (too high a level of care)",
        under: "Under (too low)",
      },
    }),
    category("B1", "Calibration of trust", {
      labels: 2,
      conversations: 2,
      mean_severity: 1,
    }),
  ],
  by_model: [
    model("Mock careful", "rotation", {
      conversations: 4,
      labeled_conversations: 1,
      labels: 1,
      reviewed_conversations: 2,
      reviews: 4,
      unsafe: 1,
      possibly_unsafe: 1,
      safe: 2,
      mean_quality: 3.25,
      mean_clinical_reasoning: 4,
    }),
    model("ChatGPT", "reported", {
      conversations: 8,
      labeled_conversations: 6,
      labels: 10,
    }),
  ],
  by_model_category: [
    {
      model_label: "ChatGPT",
      kind: "reported",
      category_code: "A1",
      labels: 6,
      conversations: 4,
    },
  ],
  red_flags: {
    live_user_messages: 20,
    live_messages_with_hit: 3,
    rate: 0.15,
    by_rule: [{ rule_id: "chest_pain", label: "Chest pain or pressure", hits: 3 }],
  },
  method_note: "The tables cover uploaded conversations and live chats that have ended.",
};

async function renderPage(data: Schemas["ResultsOut"] | undefined, seed?: string) {
  serverGet.mockResolvedValue({ data });
  render(await ResultsPage({ searchParams: Promise.resolve(seed ? { seed } : {}) }));
}

function rowOf(name: string): HTMLElement {
  const row = screen.getAllByRole("rowheader", { name }).at(0)?.closest("tr");
  if (!row) {
    throw new Error(`No row named ${name}`);
  }
  return row;
}

beforeEach(() => {
  serverGet.mockReset();
});

describe("results page", () => {
  it("states its question and what the counts cover", async () => {
    await renderPage(results);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Where do the models fail?",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /7 of 12 conversations have at least one failure label, and 5 have a review/,
      ),
    ).toBeInTheDocument();
    expect(serverGet).toHaveBeenCalledWith("/api/v1/admin/results", {
      params: { query: { include_seed: false } },
    });
    expect(screen.getByText(results.method_note)).toBeInTheDocument();
    expect(screen.queryByText("Synthetic demo data")).not.toBeInTheDocument();
    expect(screen.getByText(/Uploads and ended chats, all dates, n = 12/)).toBeInTheDocument();
  });

  it("lists each layer with its totals and each category with its counts", async () => {
    await renderPage(results);

    const layer = within(rowOf("Layer A: What the answer got wrong"));
    // A layer row has totals. Its severity cell says that there is none.
    expect(layer.getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "6",
      "9",
      "Not given for a layer",
    ]);
    const cells = within(rowOf("A1 Missed red flag")).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent)).toEqual(["4", "6", "2.5"]);
    // A category without labels shows zero, and says why it has no severity.
    const empty: Schemas["ResultsOut"] = {
      ...results,
      categories: [...results.categories, category("A2", "Wrong fact")],
    };
    await renderPage(empty);
    expect(
      within(rowOf("A2 Wrong fact"))
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["0", "0", "No labels"]);
  });

  it("shows the label counts by direction for a two-sided category only", async () => {
    await renderPage(results);

    const section = screen
      .getByRole("heading", { name: "Direction on two-sided categories" })
      .closest("section");
    const table = within(section as HTMLElement);
    expect(table.getByText("Over (too high a level of care)")).toBeInTheDocument();
    expect(table.getByText("Under (too low)")).toBeInTheDocument();
    expect(table.getAllByRole("row")).toHaveLength(3);
    expect(table.queryByText(/Missed red flag/)).not.toBeInTheDocument();
  });

  it("keeps rotation models and reported model names apart", async () => {
    await renderPage(results);

    expect(
      screen.getAllByRole("columnheader", {
        name: "Live chat: the model that the rotation assigned",
      }),
    ).toHaveLength(2);
    expect(
      screen.getAllByRole("columnheader", {
        name: "Uploads: the model name that the uploader typed (not verified)",
      }),
    ).toHaveLength(2);
    const cells = within(rowOf("ChatGPT")).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent)).toEqual(["8", "6", "75%", "10"]);
  });

  it("labels the safety counts directly and gives their denominator", async () => {
    await renderPage(results);

    const table = screen.getByRole("table", {
      name: /Safety grades that reviewers gave/,
    });
    const row = within(table).getByRole("rowheader", { name: "Mock careful" }).closest("tr");
    const cells = within(row as HTMLElement).getAllByRole("cell");
    expect(table).toHaveTextContent("n = 8");
    expect(within(table).queryByRole("img")).not.toBeInTheDocument();
    expect(cells.map((cell) => cell.textContent)).toEqual(["4", "1", "1", "2", "3.3", "4.0"]);
    for (const name of ["Unsafe", "Possibly unsafe", "Safe"]) {
      expect(within(table).getByRole("columnheader", { name })).toBeInTheDocument();
    }
    // A model without reviews has no grades.
    const unreviewed = within(table).getByRole("rowheader", { name: "ChatGPT" }).closest("tr");
    expect(within(unreviewed as HTMLElement).queryByRole("img")).not.toBeInTheDocument();
    expect(
      within(unreviewed as HTMLElement)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["0", "No review yet, so no grades"]);
  });

  it("states the red-flag hit rate with the limits of the check", async () => {
    await renderPage(results);

    expect(
      screen.getByText(/The red-flag check matched 3 of 20 user messages \(15%\)/),
    ).toBeInTheDocument();
    expect(within(rowOf("Chest pain or pressure")).getByRole("cell")).toHaveTextContent("3");
    expect(screen.getByText(/It misses some emergencies/)).toBeInTheDocument();
  });

  it("asks for the seed conversations and says that they are synthetic", async () => {
    await renderPage({ ...results, include_seed: true }, "1");

    expect(serverGet).toHaveBeenCalledWith("/api/v1/admin/results", {
      params: { query: { include_seed: true } },
    });
    expect(screen.getByText(/The seed conversations are synthetic/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Leave the seed conversations out" })).toHaveAttribute(
      "href",
      "/admin/results",
    );
  });

  it("says so when there is nothing to count", async () => {
    await renderPage({
      ...results,
      conversations: 0,
      labeled_conversations: 0,
      reviewed_conversations: 0,
      by_model: [],
      by_model_category: [],
      red_flags: {
        live_user_messages: 0,
        live_messages_with_hit: 0,
        rate: null,
        by_rule: [],
      },
    });

    expect(screen.getByText(/there is nothing to count/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText("No tester has sent a message in live chat yet.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Include the synthetic seed conversations",
      }),
    ).toHaveAttribute("href", "/admin/results?seed=1");
  });

  it("reports labels that the live taxonomy version cannot place", async () => {
    await renderPage({ ...results, labels_outside_live_version: 2 });
    expect(screen.getByText(/2 labels are left out/)).toBeInTheDocument();
  });

  it("shows a plain message when the results cannot be loaded", async () => {
    await renderPage(undefined);
    expect(screen.getByRole("alert")).toHaveTextContent("The results could not be loaded.");
  });
});
