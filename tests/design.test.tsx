/*
 * Tests of the shared pieces of the design system: the scroll area of a wide
 * table, the link back to a filtered list, the navigation button of a narrow
 * screen, and the step before an action that cannot be undone.
 */
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ApiClient, Schemas } from "@/api/client";
import { conversationsScreen } from "@/app/(app)/conversations/screen";
import { reviewQueueScreen } from "@/app/(app)/review/screen";
import { KeyboardFocusInView } from "@/components/KeyboardFocusInView";
import { BackLink, RememberList } from "@/components/ListMemory";
import { ProposalQueue } from "@/components/ProposalQueue";
import { ShellMenu } from "@/components/ShellMenu";
import { TableScroll } from "@/components/TableScroll";

const post = vi.fn();
let pathname = "/review";

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/api/client")>();
  return { ...original, api: { POST: (...args: unknown[]) => post(...args) } };
});

beforeEach(() => {
  post.mockReset();
  pathname = "/review";
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/* Lets a test decide how wide the content of every scroll area is. */
function stubWidths(content: number, area: number) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(content);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(area);
}

function smallTable() {
  return (
    <table>
      <caption>Two synthetic rows</caption>
      <tbody>
        <tr>
          <td>1</td>
        </tr>
      </tbody>
    </table>
  );
}

describe("scroll area of a table", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("names the area, lets the keyboard reach it and says so, when the table is too wide", () => {
    stubWidths(900, 320);
    render(<TableScroll label="Synthetic rows">{smallTable()}</TableScroll>);

    const area = screen.getByRole("region", { name: "Synthetic rows" });
    expect(area).toHaveAttribute("tabindex", "0");
    expect(within(area).getByRole("table")).toBeInTheDocument();
    expect(screen.getByText(/This table is wider than the screen/)).toBeInTheDocument();
  });

  it("adds no scroll area and no hint when the table fits", () => {
    stubWidths(300, 320);
    render(<TableScroll label="Synthetic rows">{smallTable()}</TableScroll>);

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(screen.queryByText(/wider than the screen/)).not.toBeInTheDocument();
    expect(screen.getByRole("table").parentElement).toHaveAttribute("data-fits", "true");
  });
});

describe("link back to a list", () => {
  it("returns to the view of the list that was open, with its filters", () => {
    render(<RememberList name="conversations" href="/conversations?labeled=by_me" />);
    render(
      <BackLink name="conversations" fallback="/conversations">
        Back to the list
      </BackLink>,
    );
    expect(screen.getByRole("link", { name: "Back to the list" })).toHaveAttribute(
      "href",
      "/conversations?labeled=by_me",
    );
  });

  it("leads to the plain list when nothing was stored, or when the stored address is another page", () => {
    const { unmount } = render(
      <BackLink name="review" fallback="/review">
        Back to the queue
      </BackLink>,
    );
    expect(screen.getByRole("link")).toHaveAttribute("href", "/review");
    unmount();

    window.sessionStorage.setItem("afp-list-address", JSON.stringify({ review: "/admin/export" }));
    render(
      <BackLink name="review" fallback="/review">
        Back to the queue
      </BackLink>,
    );
    expect(screen.getByRole("link")).toHaveAttribute("href", "/review");
  });
});

describe("navigation button of a narrow screen", () => {
  it("opens and closes the navigation, and closes it when the page changes", async () => {
    const view = render(
      <ShellMenu>
        <span>Review</span>
      </ShellMenu>,
    );
    const button = screen.getByRole("button", { name: "Menu" });
    const menu = document.getElementById("shell-menu");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls", "shell-menu");
    expect(menu).toHaveAttribute("data-open", "false");

    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(menu).toHaveAttribute("data-open", "true");

    pathname = "/conversations";
    view.rerender(
      <ShellMenu>
        <span>Review</span>
      </ShellMenu>,
    );
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(menu).toHaveAttribute("data-open", "false");
  });
});

describe("publishing a draft version", () => {
  const draft = {
    version: "0.2",
    status: "draft",
    notes: "",
    layers: [
      {
        code: "A",
        name: "What the answer got wrong",
        description: "",
        categories: [{ code: "A9", name: "Synthetic category" }],
      },
    ],
  } as unknown as Schemas["TaxonomyOut"];
  const versions = {
    live: { ...draft, version: "0.1", status: "live", layers: [] },
    draft,
    versions: [],
  } as unknown as Schemas["TaxonomyVersionsOut"];

  it("asks once more before it publishes, and says what cannot be undone", async () => {
    post.mockResolvedValue({ data: {} });
    render(<ProposalQueue pending={[]} versions={versions} />);

    await userEvent.click(screen.getByRole("button", { name: "Publish version 0.2" }));
    expect(post).not.toHaveBeenCalled();
    const confirm = screen.getByRole("group", { name: "Confirm" });
    expect(confirm).toHaveTextContent("A published version cannot be changed.");

    await userEvent.click(within(confirm).getByRole("button", { name: "Publish version 0.2 now" }));
    expect(post).toHaveBeenCalledWith("/api/v1/admin/taxonomy/draft/publish");
  });

  it("publishes nothing when the admin steps back", async () => {
    render(<ProposalQueue pending={[]} versions={versions} />);

    await userEvent.click(screen.getByRole("button", { name: "Publish version 0.2" }));
    await userEvent.click(screen.getByRole("button", { name: "Do not publish" }));

    expect(post).not.toHaveBeenCalled();
    expect(screen.queryByRole("group", { name: "Confirm" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish version 0.2" })).toBeInTheDocument();
  });
});

function listItem(id: number, title: string): Schemas["ConversationSummary"] {
  return {
    id,
    title,
    source: "uploaded",
    turn_count: 4,
    my_label_count: 0,
    my_review_done: false,
    has_red_flag: id === 7,
    created_at: "2026-01-05T10:00:00Z",
  };
}

const context = (query: Record<string, string>) => ({
  query,
  params: {},
  notFound: () => {
    throw new Error("not found");
  },
});

function client(answer: unknown): ApiClient {
  return { GET: vi.fn().mockResolvedValue(answer) } as unknown as ApiClient;
}

describe("conversation list", () => {
  it("states the count, the order and the active filters in the caption of the table", async () => {
    const items = [listItem(7, "Chest tightness"), listItem(8, "Ankle sprain")];
    const page = await conversationsScreen(
      client({ data: { items, total: 12 } }),
      context({ labeled: "not_by_me", source: "uploaded" }),
    );
    await act(async () => {
      render(page);
    });

    const table = screen.getByRole("table");
    expect(within(table).getByText(/12 conversations match the filters/)).toHaveTextContent(
      "12 conversations match the filters Not labeled by you and Uploaded, the newest first. " +
        "The table shows the newest 2.",
    );
    // The chosen value of each filter is marked for assistive technology too.
    const labels = screen.getByRole("list", { name: "Your labels" });
    expect(within(labels).getByRole("link", { name: "Not labeled by you" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(within(labels).getByRole("link", { name: "All" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Clear the filters" })).toHaveAttribute(
      "href",
      "/conversations",
    );
    // The first column is the title, as a row heading. The ID has its own column.
    const row = within(table).getByRole("rowheader", {
      name: /Chest tightness/,
    });
    expect(row).toHaveTextContent("Red-flag check");
    expect(within(table).getByRole("columnheader", { name: "ID" })).toBeInTheDocument();
  });

  it("tells an empty list apart from a filter without results", async () => {
    const none = { data: { items: [], total: 0 } };
    const filtered = await conversationsScreen(client(none), context({ source: "live_chat" }));
    const { unmount } = render(filtered);
    expect(screen.getByText(/No conversation matches the filters Live chat/)).toBeInTheDocument();
    // The filters stay on the page, with a way to clear them.
    expect(screen.getByRole("list", { name: "Source" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Clear the filters" }).length).toBeGreaterThan(0);
    unmount();

    render(await conversationsScreen(client(none), context({})));
    expect(screen.getByText(/There are no conversations yet/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Clear the filters" })).not.toBeInTheDocument();
  });

  it("says that the list was not loaded when the request fails", async () => {
    render(await conversationsScreen(client({ data: undefined }), context({})));
    expect(screen.getByRole("alert")).toHaveTextContent("Not loaded.");
  });
});

describe("review queue", () => {
  it("states how many conversations wait, in which order, and how many reviews each has", async () => {
    const waiting = [
      {
        id: 7,
        title: "Chest tightness",
        turn_count: 4,
        has_red_flag: true,
        has_other_review: true,
        my_label_count: 1,
      },
      {
        id: 8,
        title: "",
        turn_count: 2,
        has_red_flag: false,
        has_other_review: false,
        my_label_count: 0,
      },
    ];
    const page = await reviewQueueScreen(client({ data: { waiting, waiting_total: 5, done: [] } }));
    render(page);

    const table = screen.getByRole("table");
    expect(
      within(table).getByText(/5 conversations are waiting for your review/),
    ).toHaveTextContent("The table shows the first 2.");
    const first = within(table)
      .getByRole("rowheader", { name: /Chest tightness/ })
      .closest("tr");
    expect(within(first as HTMLElement).getByText("1, by another reviewer")).toBeInTheDocument();
    // A conversation without a title still has a label that a person can read.
    expect(within(table).getByRole("link", { name: "Conversation 8" })).toHaveAttribute(
      "href",
      "/review/8",
    );
    expect(screen.getByRole("link", { name: "Review the first conversation" })).toHaveAttribute(
      "href",
      "/review/7",
    );
  });

  it("says what to expect when nothing waits", async () => {
    render(await reviewQueueScreen(client({ data: { waiting: [], waiting_total: 0, done: [] } })));
    expect(screen.getByText(/No conversation is waiting for your review/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("a text field reached with the Tab key", () => {
  it("is brought into view after Tab, and is left alone after a click", async () => {
    const scrollIntoView = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
    render(
      <>
        <KeyboardFocusInView />
        <button type="button">Before</button>
        <label>
          Notes
          <textarea />
        </label>
        <input aria-label="Short field" />
      </>,
    );
    const user = userEvent.setup();

    await user.tab();
    expect(scrollIntoView).not.toHaveBeenCalled();
    await user.tab();
    expect(screen.getByLabelText("Notes")).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });

    // A one-line field needs no help: the browser shows all of it.
    await user.tab();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    // After a click the field is where the person pointed.
    await user.click(screen.getByRole("button", { name: "Before" }));
    await user.click(screen.getByLabelText("Notes"));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
