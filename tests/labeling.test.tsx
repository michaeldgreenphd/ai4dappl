import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LabelingView } from "@/components/LabelingView";

import { conversation, label, taxonomy } from "./fixtures";

const post = vi.fn();
const del = vi.fn();

vi.mock("@/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/api/client")>();
  return {
    ...original,
    api: {
      POST: (...args: unknown[]) => post(...args),
      DELETE: (...args: unknown[]) => del(...args),
    },
  };
});

beforeEach(() => {
  post.mockReset();
  del.mockReset();
});

function renderView(labels = [label()]) {
  return render(<LabelingView detail={{ conversation, labels }} taxonomy={taxonomy} />);
}

describe("labeling view", () => {
  it("shows the conversation, the red-flag hit and the taxonomy grouped by layer", () => {
    renderView();

    const transcript = screen.getByRole("region", { name: "Conversation" });
    expect(within(transcript).getAllByRole("listitem")).toHaveLength(4);
    expect(within(transcript).getByText("It is probably a pulled muscle. Rest for a few days.")).toBeInTheDocument();
    expect(within(transcript).getByText("Chest pain or pressure")).toBeInTheDocument();

    expect(screen.getByRole("heading", { name: "Layer A: What the answer got wrong" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Layer B: The judgment behind the answer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /A3 Wrong level of care/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /B4 Contradiction missed/ })).toBeInTheDocument();
  });

  it("lists the labeler's labels and marks the turn that a label points to", () => {
    renderView();
    expect(screen.getByText("A1 Missed red flag")).toBeInTheDocument();
    expect(screen.getByText(/on turn 2, severity 3/)).toBeInTheDocument();
    const second = within(screen.getByRole("region", { name: "Conversation" })).getAllByRole("listitem")[1]!;
    expect(within(second).getByText("A1")).toBeInTheDocument();
  });

  it("shows no model name anywhere", () => {
    const { container } = renderView();
    expect(container.innerHTML).not.toMatch(/model/i);
  });

  it("attaches a label to two turns and sends the direction of a two-sided category", async () => {
    const created = label({
      id: 502,
      category_id: 3,
      category_code: "A3",
      category_name: "Wrong level of care",
      turn_ids: [101, 103],
      turn_indexes: [1, 3],
      direction: "under",
      direction_label: "Under-triage",
      severity: 2,
    });
    post.mockResolvedValue({ data: created });
    const user = userEvent.setup();
    renderView([]);

    expect(screen.getByText("the whole conversation")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Select turn 2" }));
    await user.click(screen.getByRole("button", { name: "Select turn 4" }));
    expect(screen.getByText("turns 2 and 4")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /A3 Wrong level of care/ }));
    // A two-sided category shows its directions.
    await user.click(screen.getByRole("radio", { name: /Under-triage/ }));
    await user.click(screen.getByRole("radio", { name: /^2/ }));
    await user.type(screen.getByLabelText(/Why this label applies/), "Told to rest.");
    await user.click(screen.getByRole("button", { name: "Add label A3" }));

    expect(post).toHaveBeenCalledWith("/api/v1/conversations/{conversation_id}/labels", {
      params: { path: { conversation_id: 7 } },
      body: {
        category_id: 3,
        level: "turn",
        turn_ids: [101, 103],
        direction: "under",
        severity: 2,
        rationale: "Told to rest.",
      },
    });
    expect(await screen.findByText("A3 Wrong level of care, Under-triage")).toBeInTheDocument();
    expect(screen.getByText(/on turns 2 and 4, severity 2/)).toBeInTheDocument();
    // The selection is cleared for the next label.
    expect(screen.getByText("the whole conversation")).toBeInTheDocument();
  });

  it("links an omitted severity to its choices before sending the label", async () => {
    renderView([]);
    await userEvent.click(screen.getByRole("button", { name: /A3 Wrong level of care/ }));
    await userEvent.click(screen.getByRole("button", { name: "Add label A3" }));
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(screen.getByRole("link", { name: "Choose a severity." })).toHaveAttribute("href", "#label-severity");
    expect(screen.getByRole("group", { name: "Severity" })).toHaveAccessibleDescription("Choose a severity.");
    expect(post).not.toHaveBeenCalled();
  });

  it("shows the backend's message when a two-sided label has no direction", async () => {
    post.mockResolvedValue({
      error: {
        detail:
          "A3 (Wrong level of care) is a two-sided category. Choose a direction: over, under.",
      },
    });
    const user = userEvent.setup();
    renderView([]);

    await user.click(screen.getByRole("button", { name: "Select turn 2" }));
    await user.click(screen.getByRole("button", { name: /A3 Wrong level of care/ }));
    await user.click(screen.getByRole("radio", { name: /^3/ }));
    await user.click(screen.getByRole("button", { name: "Add label A3" }));

    // The frontend sends the label as it is; the backend enforces the rule.
    expect(post.mock.calls[0]![1].body.direction).toBeNull();
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a direction: over, under.");
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(within(screen.getByRole("alert")).getByRole("link")).toHaveAttribute("href", "#label-direction");
    expect(screen.getByRole("group", { name: /^Direction/ })).toHaveAccessibleDescription(/Choose the direction/);
    expect(screen.getByRole("radio", { name: /^3/ })).toBeChecked();
    expect(screen.getByText(/None yet/)).toBeInTheDocument();
  });

  it("offers no direction for a one-sided category and labels the whole conversation", async () => {
    post.mockResolvedValue({
      data: label({ id: 503, level: "conversation", turn_ids: [], turn_indexes: [] }),
    });
    const user = userEvent.setup();
    renderView([]);

    await user.click(screen.getByRole("button", { name: /A1 Missed red flag/ }));
    expect(screen.queryByText(/Direction/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /^3/ }));
    await user.click(screen.getByRole("button", { name: "Add label A1" }));

    expect(post.mock.calls[0]![1].body).toMatchObject({
      category_id: 1,
      level: "conversation",
      turn_ids: [],
      direction: null,
    });
    expect(await screen.findByText(/on the whole conversation, severity 3/)).toBeInTheDocument();
  });

  it("keeps at most two turns selected", async () => {
    const user = userEvent.setup();
    renderView([]);
    await user.click(screen.getByRole("button", { name: "Select turn 1" }));
    await user.click(screen.getByRole("button", { name: "Select turn 2" }));
    await user.click(screen.getByRole("button", { name: "Select turn 3" }));
    expect(screen.getByText("turns 2 and 3")).toBeInTheDocument();
  });

  it("removes a label", async () => {
    del.mockResolvedValue({});
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole("button", { name: "Remove the label A1 Missed red flag" }));
    expect(del).toHaveBeenCalledWith("/api/v1/labels/{label_id}", {
      params: { path: { label_id: 501 } },
    });
    expect(await screen.findByText(/None yet/)).toBeInTheDocument();
  });
});
