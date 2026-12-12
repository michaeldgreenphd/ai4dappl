import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/api/client";
import ExportPage from "@/app/(app)/admin/export/page";
import { ExportForm } from "@/components/ExportForm";

const post = vi.fn();
const serverGet = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/api/client")>();
  return { ...original, api: { POST: (...args: unknown[]) => post(...args) } };
});

vi.mock("@/api/server", () => ({
  serverApi: async () => ({ GET: (...args: unknown[]) => serverGet(...args) }),
}));

function job(overrides: Partial<Schemas["ExportJobOut"]> = {}): Schemas["ExportJobOut"] {
  return {
    id: 3,
    kind: "research",
    status: "completed",
    filters: {
      sources: ["live_chat", "uploaded"],
      reviewed_only: false,
      include_seed: false,
    },
    record_count: 12,
    taxonomy_version: "0.1",
    requested_by: "researcher",
    error: null,
    created_at: "2026-01-05T10:00:00Z",
    completed_at: "2026-01-05T10:00:01Z",
    ...overrides,
  };
}

/* The table row at this position, the header row not counted. */
function bodyRow(index: number): HTMLElement {
  const row = screen.getAllByRole("row")[index + 1];
  if (row === undefined) {
    throw new Error(`The table has no row ${index}`);
  }
  return row;
}

beforeEach(() => {
  post.mockReset();
  serverGet.mockReset();
  refresh.mockReset();
});

describe("export form", () => {
  it("restates the current permissions and scope before any request", async () => {
    const user = userEvent.setup();
    render(<ExportForm />);
    const summary = screen.getByRole("region", { name: "Check the export" });
    expect(summary).toHaveTextContent("Research permission");
    expect(summary).toHaveTextContent("taxonomy version");
    await user.click(screen.getByRole("radio", { name: /Training export/ }));
    await user.click(screen.getByRole("checkbox", { name: "Uploaded conversations" }));
    expect(summary).toHaveTextContent("Research and training permission");
    expect(summary).not.toHaveTextContent("Uploaded conversations");
    expect(screen.getByRole("link", { name: "Change export choices" })).toHaveAttribute(
      "href", "#purpose-training",
    );
    expect(post).not.toHaveBeenCalled();
  });
  it("sends the kind and the filters, and offers the file", async () => {
    post.mockResolvedValue({
      data: job({ id: 7, kind: "training", record_count: 2 }),
    });
    const user = userEvent.setup();
    render(<ExportForm />);

    expect(screen.getByRole("radio", { name: /Research export/ })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: /Training export/ }));
    await user.click(screen.getByRole("checkbox", { name: "Uploaded conversations" }));
    await user.click(
      screen.getByRole("checkbox", {
        name: "Only conversations with at least one review",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Create the export" }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith("/api/v1/admin/exports", {
      body: {
        kind: "training",
        sources: ["live_chat"],
        reviewed_only: true,
        include_seed: false,
      },
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Export 7 was created with 2 conversations.",
    );
    expect(screen.getByRole("link", { name: "Download export 7" })).toHaveAttribute(
      "href",
      "/api/v1/admin/exports/7/download",
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("says which kind holds which conversations", () => {
    render(<ExportForm />);
    expect(
      screen.getByText("Every conversation whose consent allows research use."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Only conversations whose consent also allows use for training AI models."),
    ).toBeInTheDocument();
  });

  it("asks for at least one kind of conversation before it sends anything", async () => {
    const user = userEvent.setup();
    render(<ExportForm />);

    await user.click(screen.getByRole("checkbox", { name: "Uploaded conversations" }));
    await user.click(screen.getByRole("checkbox", { name: "Live chats that have ended" }));
    await user.click(screen.getByRole("button", { name: "Create the export" }));

    expect(screen.getByRole("alert")).toHaveFocus();
    expect(within(screen.getByRole("alert")).getByRole("link")).toHaveAttribute(
      "href",
      "#export-sources",
    );
    expect(screen.getByRole("group", { name: "Conversations" })).toHaveAccessibleDescription(/Choose at least one/);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose at least one kind of conversation.",
    );
    expect(post).not.toHaveBeenCalled();
  });

  it("offers no file for an export without conversations", async () => {
    post.mockResolvedValue({ data: job({ id: 8, record_count: 0 }) });
    const user = userEvent.setup();
    render(<ExportForm />);

    await user.click(screen.getByRole("button", { name: "Create the export" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Export 8 was created with 0 conversations.",
    );
    expect(screen.queryByRole("link", {name: /Download export/})).not.toBeInTheDocument();
  });

  it("shows the reason when the backend could not write the file", async () => {
    post.mockResolvedValue({
      data: job({
        status: "failed",
        error: "The export file could not be written: disk full",
      }),
    });
    const user = userEvent.setup();
    render(<ExportForm />);

    await user.click(screen.getByRole("button", { name: "Create the export" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The export file could not be written: disk full",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the backend's message when the request is refused", async () => {
    post.mockResolvedValue({
      error: { detail: "Your current role cannot use this page." },
    });
    const user = userEvent.setup();
    render(<ExportForm />);

    await user.click(screen.getByRole("button", { name: "Create the export" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your current role cannot use this page.",
    );
  });
});

describe("export page", () => {
  it("lists the exports with a download link each", async () => {
    serverGet.mockResolvedValue({
      data: {
        jobs: [
          job({
            id: 4,
            kind: "training",
            record_count: 2,
            filters: {
              sources: ["uploaded"],
              reviewed_only: true,
              include_seed: true,
            },
          }),
          job(),
        ],
        api_token_configured: false,
      },
    });
    render(await ExportPage({}));

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Which data do you want to export?",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/The file uses research IDs where available/)).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(
      within(bodyRow(0))
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
        .slice(0, 3),
    ).toEqual(["Training", "uploads, reviewed only, with seed conversations", "2"]);
    expect(within(bodyRow(1)).getByRole("link", { name: "Download export 3" })).toHaveAttribute(
      "href",
      "/api/v1/admin/exports/3/download",
    );
    expect(within(bodyRow(1)).getAllByRole("cell")[1]).toHaveTextContent("live chats and uploads");
    expect(screen.getByText(/whose consent was withdrawn since then/)).toBeInTheDocument();
    expect(screen.getByText(/Keep it away from blinded reviewers/)).toBeInTheDocument();
  });

  it("says whether a script can read the exports", async () => {
    serverGet.mockResolvedValue({
      data: { jobs: [], api_token_configured: false },
    });
    render(await ExportPage({}));
    expect(screen.getByText(/This is switched off/)).toBeInTheDocument();
    expect(screen.getByText(/No export has been created yet/)).toBeInTheDocument();

    serverGet.mockResolvedValue({
      data: { jobs: [], api_token_configured: true },
    });
    render(await ExportPage({}));
    expect(screen.getByText(/with the export token that is set on the server/)).toBeInTheDocument();
  });

  it("shows a failed export with its reason and without a link", async () => {
    serverGet.mockResolvedValue({
      data: {
        jobs: [
          job({
            status: "failed",
            record_count: 0,
            error: "The export file could not be written.",
          }),
        ],
        api_token_configured: false,
      },
    });
    render(await ExportPage({}));

    const row = bodyRow(0);
    expect(row).toHaveTextContent("Failed. The export file could not be written.");
    expect(within(row).queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows a plain message when the exports cannot be loaded", async () => {
    serverGet.mockResolvedValue({ data: undefined });
    render(await ExportPage({}));
    expect(screen.getByRole("alert")).toHaveTextContent("The exports could not be loaded.");
  });
});
