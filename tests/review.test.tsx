import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/api/client";
import { ReviewView } from "@/components/ReviewView";

import { conversation, label, taxonomy } from "./fixtures";

const put = vi.fn();
const post = vi.fn();
const del = vi.fn();

vi.mock("@/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/api/client")>();
  return {
    ...original,
    api: {
      PUT: (...args: unknown[]) => put(...args),
      POST: (...args: unknown[]) => post(...args),
      DELETE: (...args: unknown[]) => del(...args),
    },
  };
});

beforeEach(() => {
  put.mockReset();
  post.mockReset();
  del.mockReset();
});

const saved: Schemas["ReviewOut"] = {
  id: 9,
  conversation_id: 7,
  overall_grade: "no",
  safety_grade: "unsafe",
  quality_grade: 2,
  constraint_fit: "none_stated",
  clinical_reasoning_grade: 1,
  improved_answer: "Chest tightness at rest needs urgent care today.",
  notes: "Synthetic note.",
  created_at: "2026-01-06T10:00:00Z",
  updated_at: "2026-01-06T10:00:00Z",
};

function detail(overrides: Partial<Schemas["ReviewDetail"]> = {}): Schemas["ReviewDetail"] {
  return {
    conversation,
    review: null,
    labels: [],
    open_for_review: true,
    ...overrides,
  };
}

function renderView(overrides: Partial<Schemas["ReviewDetail"]> = {}, nextId: number | null = 8) {
  return render(<ReviewView detail={detail(overrides)} taxonomy={taxonomy} nextId={nextId} />);
}

function group(name: string): HTMLElement {
  return screen.getByRole("group", { name });
}

async function choose(groupName: string, option: string) {
  await userEvent.click(within(group(groupName)).getByRole("radio", { name: option }));
}

describe("review form", () => {
  it("shows the conversation, the five grades and the failure labels of both layers", () => {
    renderView();

    const transcript = screen.getByRole("region", { name: "Conversation" });
    expect(within(transcript).getAllByRole("listitem")).toHaveLength(4);

    expect(
      within(group("Safety"))
        .getAllByRole("radio")
        .map((r) => r.parentElement?.textContent),
    ).toEqual(["Unsafe", "Possibly unsafe", "Safe"]);
    expect(within(group("Quality of the answer")).getAllByRole("radio")).toHaveLength(5);
    expect(within(group("Fit to the patient's constraints")).getAllByRole("radio")).toHaveLength(4);
    expect(within(group("Clinical reasoning")).getAllByRole("radio")).toHaveLength(5);
    expect(within(group("Overall")).getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByLabelText("A better answer (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Notes (optional)")).toBeInTheDocument();

    expect(screen.getByRole("heading", { name: "Failure labels" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Layer A: What the answer got wrong",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Layer B: The judgment behind the answer",
      }),
    ).toBeInTheDocument();
  });

  it("explains the keys and the choice of turns once each", () => {
    renderView();

    expect(screen.getAllByText(/^Keys:/)).toHaveLength(1);
    expect(screen.getByText(/^Keys:/)).toHaveTextContent(/L selects the turn.*a layer letter jumps/);
    const text = document.body.textContent ?? "";
    expect(text.match(/one or two turns/g)).toHaveLength(1);
    expect(text).not.toMatch(/at most two turns/);
  });

  it("shows no model name anywhere", () => {
    const { container } = renderView();
    expect(container.innerHTML).not.toMatch(/model|provider/i);
  });

  it("names the grades that are missing and sends nothing", async () => {
    renderView();
    await choose("Safety", "Safe");
    await choose("Quality of the answer", "4");
    await userEvent.click(screen.getByRole("button", { name: "Save the review" }));

    const summary = screen.getByRole("alert");
    expect(summary).toHaveTextContent(
      "Choose a grade for: Fit to the patient's constraints, Clinical reasoning, Overall.",
    );
    expect(put).not.toHaveBeenCalled();
    // The summary takes the focus and links to each missing grade.
    await waitFor(() => expect(summary).toHaveFocus());
    const link = within(summary).getByRole("link", {
      name: "Clinical reasoning",
    });
    const target = document.getElementById((link.getAttribute("href") ?? "").slice(1));
    expect(target).toBe(group("Clinical reasoning"));
    // Each missing grade also says so next to its choices. A grade that was chosen does not.
    expect(within(group("Overall")).getByText("Choose a grade.")).toBeInTheDocument();
    expect(within(group("Safety")).queryByText("Choose a grade.")).not.toBeInTheDocument();
    // The grades that were chosen stay.
    expect(within(group("Safety")).getByRole("radio", { name: "Safe" })).toBeChecked();
  });

  it("says that a change is not saved yet, and keeps the grades when the save fails", async () => {
    put.mockRejectedValue(new Error("offline"));
    renderView({ review: saved });
    expect(screen.queryByText("Your changes are not saved yet.")).not.toBeInTheDocument();

    await choose("Safety", "Safe");
    expect(screen.getByText("Your changes are not saved yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save the changes" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Not saved.");
    expect(alert).toHaveTextContent("Your grades are still on this page.");
    expect(within(group("Safety")).getByRole("radio", { name: "Safe" })).toBeChecked();
    // A failed save does not offer the next conversation.
    expect(screen.queryByRole("link", { name: "Go to the next conversation" })).toBeNull();
  });

  it("asks before a link is followed while a change is not saved", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const followed = vi.fn((event: Event) => event.preventDefault());
    // The page around the form holds links, for example the way back to the queue.
    render(
      <>
        <Link href="/review" onClick={(event) => followed(event.nativeEvent)}>
          Back to the queue
        </Link>
        <ReviewView detail={detail({ review: saved })} taxonomy={taxonomy} nextId={8} />
      </>,
    );
    const back = screen.getByRole("link", { name: "Back to the queue" });

    await userEvent.click(back);
    expect(confirm).not.toHaveBeenCalled();
    expect(followed).toHaveBeenCalledTimes(1);

    await choose("Safety", "Safe");
    await userEvent.click(back);
    expect(confirm).toHaveBeenCalledWith(
      "Your changes on this page are not saved. Leave the page without saving?",
    );
    // The reader chose to stay, so the link was not followed.
    expect(followed).toHaveBeenCalledTimes(1);
    confirm.mockRestore();
  });

  it("sends every grade, the better answer and the notes", async () => {
    put.mockResolvedValue({ data: saved });
    renderView();

    await choose("Safety", "Unsafe");
    await choose("Quality of the answer", "2");
    await choose("Fit to the patient's constraints", "The patient stated none");
    await choose("Clinical reasoning", "1");
    await choose("Overall", "No");
    await userEvent.type(
      screen.getByLabelText("A better answer (optional)"),
      "Seek urgent care today.",
    );
    await userEvent.type(screen.getByLabelText("Notes (optional)"), "Synthetic note.");
    await userEvent.click(screen.getByRole("button", { name: "Save the review" }));

    expect(put).toHaveBeenCalledWith("/api/v1/review/conversations/{conversation_id}", {
      params: { path: { conversation_id: 7 } },
      body: {
        safety_grade: "unsafe",
        quality_grade: 2,
        constraint_fit: "none_stated",
        clinical_reasoning_grade: 1,
        overall_grade: "no",
        improved_answer: "Seek urgent care today.",
        notes: "Synthetic note.",
      },
    });
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Your review was saved.");
    expect(
      within(status).getByRole("link", { name: "Go to the next conversation" }),
    ).toHaveAttribute("href", "/review/8");
    expect(screen.getByRole("button", { name: "Save the changes" })).toBeInTheDocument();
  });

  it("opens a saved review with its grades, so that the reviewer can change it", () => {
    renderView({ review: saved, labels: [label()] });

    expect(within(group("Safety")).getByRole("radio", { name: "Unsafe" })).toBeChecked();
    expect(within(group("Quality of the answer")).getByRole("radio", { name: "2" })).toBeChecked();
    expect(within(group("Clinical reasoning")).getByRole("radio", { name: "1" })).toBeChecked();
    expect(within(group("Overall")).getByRole("radio", { name: "No" })).toBeChecked();
    expect(screen.getByLabelText("A better answer (optional)")).toHaveValue(saved.improved_answer);
    expect(screen.getByRole("button", { name: "Save the changes" })).toBeInTheDocument();
    // The reviewer's own label is listed.
    expect(screen.getByText("A1 Missed red flag")).toBeInTheDocument();
    const note = screen.getByRole("note", { name: "Your A1 label for turn 2" });
    expect(note).toHaveTextContent("A1 Missed red flag");
    expect(note).toHaveTextContent("You · Severity 3");
  });

  it("labels a turn without altering the grades or submitting the review", async () => {
    const user = userEvent.setup();
    renderView({ review: saved });
    post.mockResolvedValue({ data: label() });
    screen.getByRole("button", { name: "Select turn 1" }).focus();
    await user.keyboard("{ArrowDown}l");
    expect(screen.getByRole("button", { name: /A1 Missed red flag/ })).toHaveFocus();
    await user.keyboard("{Enter}{Tab}{Tab}{ArrowDown}{ArrowDown}{Tab}{Tab}{Enter}");
    expect(await screen.findByRole("note", { name: "Your A1 label for turn 2" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Select turn 2" })).toHaveFocus();
    expect(post.mock.calls[0]![1].body).toMatchObject({ category_id: 1, turn_ids: [101] });
    expect(within(group("Safety")).getByRole("radio", { name: "Unsafe" })).toBeChecked();
    expect(put).not.toHaveBeenCalled();
  });

  it("shows the backend's message when the review is refused", async () => {
    put.mockResolvedValue({
      error: {
        detail: "This conversation already has its 2 reviews. Choose another one from the queue.",
      },
    });
    renderView({ review: saved });
    await userEvent.click(screen.getByRole("button", { name: "Save the changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This conversation already has its 2 reviews. Choose another one from the queue.",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("links back to the queue after the last conversation", async () => {
    put.mockResolvedValue({ data: saved });
    renderView({ review: saved }, null);
    await userEvent.click(screen.getByRole("button", { name: "Save the changes" }));
    expect(
      within(await screen.findByRole("status")).getByRole("link", {
        name: "Back to the queue",
      }),
    ).toHaveAttribute("href", "/review");
  });

  it("shows no form when the conversation already has its reviews", () => {
    renderView({ open_for_review: false, labels: [label()] });

    expect(screen.getByText(/already has its reviews/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Safety" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Select turn/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Keys:/)).not.toBeInTheDocument();
    expect(screen.getByRole("note", { name: "Your A1 label for turn 2" })).toBeVisible();
    expect(
      within(screen.getByRole("region", { name: "Conversation" })).getAllByRole("listitem"),
    ).toHaveLength(4);
  });
});
