/*
 * The proposal queue of the admin taxonomy page: the two texts that a category
 * needs, and where a refusal of the backend is shown. Every text is synthetic.
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/api/client";
import { ProposalQueue } from "@/components/ProposalQueue";
import * as demo from "@/lib/demo";

const post = vi.fn();
const remove = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace: vi.fn() }),
}));

vi.mock("@/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/api/client")>();
  return {
    ...original,
    api: {
      POST: (...args: unknown[]) => post(...args),
      DELETE: (...args: unknown[]) => remove(...args),
    },
  };
});

function proposal(id: number, texts: Partial<Schemas["ProposalAdmin"]>): Schemas["ProposalAdmin"] {
  return {
    id,
    layer_code: "A",
    name: `Synthetic category ${id}`,
    definition: "A synthetic definition for this test.",
    good_practice: "",
    example: "",
    has_direction: false,
    directions: [],
    rationale: "",
    source_conversation_id: null,
    status: "pending",
    decision_note: "",
    accepted_code: null,
    accepted_in_version: null,
    created_at: "2026-01-05T10:00:00Z",
    proposed_by: "clinician-a",
    ...texts,
  };
}

const COMPLETE = proposal(1, {
  good_practice: "A synthetic description of good practice.",
  example: "A synthetic example.",
});
const WITHOUT_TEXTS = proposal(2, {});
const WITHOUT_EXAMPLE = proposal(3, { good_practice: "A synthetic description of good practice." });

const NO_DRAFT = {
  live: { version: "0.1", status: "live", notes: "", layers: [] },
  draft: null,
  versions: [],
} as unknown as Schemas["TaxonomyVersionsOut"];
const draft = {
  version: "0.2",
  status: "draft",
  notes: "",
  layers: [
    {
      code: "A",
      name: "What the answer got wrong",
      description: "",
      categories: [{ code: "A12", name: "Synthetic category" }],
    },
  ],
} as unknown as Schemas["TaxonomyOut"];
const WITH_DRAFT = { ...NO_DRAFT, draft } as Schemas["TaxonomyVersionsOut"];

const REFUSAL =
  "This proposal has no example. A category needs both texts. Add the missing text when you " +
  "accept the proposal, or reject it with a note that asks the proposer for it.";

/* The part of the page that belongs to one proposal. */
function entry(item: Schemas["ProposalAdmin"]): HTMLElement {
  const found = screen.getByRole("heading", { name: item.name }).closest("li");
  if (found === null) {
    throw new Error(`no entry for ${item.name}`);
  }
  return found;
}

beforeEach(() => {
  post.mockReset();
  remove.mockReset();
  refresh.mockReset();
});

describe("proposal queue: the texts of a category", () => {
  it("keeps the synthetic source beside the discard count without deleting the draft", async () => {
    const mode = vi.spyOn(demo, "DEMO_MODE", "get").mockReturnValue(true);
    try {
      render(<ProposalQueue pending={[]} versions={WITH_DRAFT} />);
      await userEvent.click(screen.getByRole("button", { name: "Discard the draft" }));
      const confirmation = screen.getByRole("group", { name: "Confirm" });
      expect(within(confirmation).getByText("Synthetic demo data")).toBeVisible();
      expect(confirmation).toHaveTextContent("1 category");
      expect(remove).not.toHaveBeenCalled();
    } finally {
      mode.mockRestore();
    }
  });

  it("offers a field for each text that a proposal came without", () => {
    render(
      <ProposalQueue pending={[COMPLETE, WITHOUT_TEXTS, WITHOUT_EXAMPLE]} versions={NO_DRAFT} />,
    );

    const neither = within(entry(WITHOUT_TEXTS));
    const practice = neither.getByLabelText("Good practice: what a clinician does instead");
    expect(practice).toHaveAccessibleDescription(
      /The proposal has no description of good practice, and a category needs one\./,
    );
    // The field for the example repeats the rule against real patient text.
    expect(neither.getByLabelText("Example")).toHaveAccessibleDescription(
      /The proposal has no example, and a category needs one\. Write a synthetic example\. Do not paste real patient text\./,
    );

    const oneMissing = within(entry(WITHOUT_EXAMPLE));
    expect(oneMissing.getByLabelText("Example")).toBeInTheDocument();
    expect(oneMissing.queryByLabelText(/^Good practice/)).toBeNull();
    // A text of the proposal is shown as it was written, not in a field.
    expect(oneMissing.getByText("A synthetic description of good practice.").tagName).toBe("DD");

    const complete = within(entry(COMPLETE));
    expect(complete.queryByLabelText("Example")).toBeNull();
    expect(complete.queryByLabelText(/^Good practice/)).toBeNull();
  });

  it("sends the texts that the admin wrote with the acceptance", async () => {
    post.mockResolvedValue({ data: {} });
    render(<ProposalQueue pending={[WITHOUT_TEXTS]} versions={NO_DRAFT} />);
    const fields = within(entry(WITHOUT_TEXTS));

    await userEvent.type(
      fields.getByLabelText("Good practice: what a clinician does instead"),
      "  Say when to check back.  ",
    );
    await userEvent.type(fields.getByLabelText("Example"), "Synthetic: no follow-up was named.");
    await userEvent.type(fields.getByLabelText("Note to the proposer (optional)"), "Texts added.");
    await userEvent.click(fields.getByRole("button", { name: "Accept into the draft" }));

    expect(post).toHaveBeenCalledWith("/api/v1/admin/proposals/{proposal_id}/accept", {
      params: { path: { proposal_id: WITHOUT_TEXTS.id } },
      body: {
        name: WITHOUT_TEXTS.name,
        good_practice: "Say when to check back.",
        example: "Synthetic: no follow-up was named.",
        note: "Texts added.",
      },
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("leaves the texts of a complete proposal to the backend", async () => {
    post.mockResolvedValue({ data: {} });
    render(<ProposalQueue pending={[COMPLETE]} versions={NO_DRAFT} />);

    await userEvent.click(screen.getByRole("button", { name: "Accept into the draft" }));

    expect(post).toHaveBeenCalledWith("/api/v1/admin/proposals/{proposal_id}/accept", {
      params: { path: { proposal_id: COMPLETE.id } },
      body: { name: COMPLETE.name, good_practice: null, example: null, note: "" },
    });
  });

  it("shows the backend's refusal with the proposal and keeps what was entered", async () => {
    // The page does not check the texts itself. The backend refuses, and its
    // message says what is missing.
    post.mockResolvedValue({ error: { detail: REFUSAL } });
    render(<ProposalQueue pending={[COMPLETE, WITHOUT_TEXTS]} versions={NO_DRAFT} />);
    const fields = within(entry(WITHOUT_TEXTS));

    await userEvent.type(
      fields.getByLabelText("Good practice: what a clinician does instead"),
      "Say when to check back.",
    );
    await userEvent.click(fields.getByRole("button", { name: "Accept into the draft" }));

    expect(post).toHaveBeenCalledTimes(1);
    expect(fields.getByRole("alert")).toHaveTextContent(`Not accepted. ${REFUSAL}`);
    expect(fields.getByRole("alert")).toHaveFocus();
    expect(within(fields.getByRole("alert")).getByRole("link")).toHaveAttribute("href", `#example-${WITHOUT_TEXTS.id}`);
    expect(fields.getByLabelText("Example")).toHaveAccessibleDescription(/Do not paste real patient text. Write a synthetic example/);
    expect(fields.getByLabelText("Good practice: what a clinician does instead")).not.toBeInvalid();
    expect(within(entry(COMPLETE)).queryByRole("alert")).toBeNull();
    expect(fields.getByLabelText("Good practice: what a clinician does instead")).toHaveValue(
      "Say when to check back.",
    );
    expect(refresh).not.toHaveBeenCalled();
    expect(fields.getByRole("button", { name: "Accept into the draft" })).toBeEnabled();
  });

  it("says so when a decision could not be sent, and keeps the proposal", async () => {
    post.mockRejectedValue(new TypeError("synthetic network failure"));
    render(<ProposalQueue pending={[COMPLETE]} versions={NO_DRAFT} />);
    const fields = within(entry(COMPLETE));

    await userEvent.type(fields.getByLabelText("Note to the proposer (optional)"), "Out of scope.");
    await userEvent.click(fields.getByRole("button", { name: "Reject" }));

    expect(fields.getByRole("alert")).toHaveTextContent(
      "Not rejected. The backend cannot be reached. Try again in a moment.",
    );
    expect(fields.getByLabelText("Note to the proposer (optional)")).toHaveValue("Out of scope.");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows a refusal to publish with the draft version", async () => {
    const message = "The draft cannot be published: A12 has no example.";
    post.mockResolvedValue({ error: { detail: message } });
    render(<ProposalQueue pending={[COMPLETE]} versions={WITH_DRAFT} />);
    const section = within(screen.getByRole("region", { name: "Draft version" }));

    await userEvent.click(section.getByRole("button", { name: "Publish version 0.2" }));
    await userEvent.click(section.getByRole("button", { name: "Publish version 0.2 now" }));

    expect(section.getByRole("alert")).toHaveTextContent(`Not published. ${message}`);
    expect(within(entry(COMPLETE)).queryByRole("alert")).toBeNull();
  });
});
