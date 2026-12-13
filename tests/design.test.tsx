/*
 * Tests of the shared pieces of the design system: the scroll area of a wide
 * table, the link back to a filtered list, the navigation button of a narrow
 * screen, and the step before an action that cannot be undone.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ApiClient, Schemas } from "@/api/client";
import { adminOverviewScreen } from "@/app/(app)/admin/screen";
import { labelingScreen } from "@/app/(app)/conversations/[id]/screen";
import { conversationsScreen, PAGE_SIZE } from "@/app/(app)/conversations/screen";
import { reviewScreen } from "@/app/(app)/review/[id]/screen";
import { reviewQueueScreen } from "@/app/(app)/review/screen";
import { proposeScreen } from "@/app/(app)/taxonomy/propose/screen";
import { taxonomyScreen } from "@/app/(app)/taxonomy/screen";
import { KeyboardFocusInView } from "@/components/KeyboardFocusInView";
import { BackLink, RememberList } from "@/components/ListMemory";
import { NavLinks } from "@/components/NavLinks";
import { ProposalQueue } from "@/components/ProposalQueue";
import { ShellMenu } from "@/components/ShellMenu";
import { TableScroll } from "@/components/TableScroll";
import { ADMIN_FIXTURES } from "@/demo/fixturesAdmin";
import { navFor } from "@/lib/roles";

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
    expect(area).toHaveAccessibleDescription(/use the arrow keys/);
    expect(within(area).getByRole("table")).toBeInTheDocument();
    expect(screen.getByText(/This table is wider than the screen/)).toBeInTheDocument();
  });

  it("moves the original column headings and stops at the table boundary", () => {
    stubWidths(900, 320);
    const { unmount } = render(
      <TableScroll label="Synthetic scores" wide>
        <table>
          <caption>Scores by record</caption>
          <thead>
            <tr>
              <th scope="col">Record</th>
              <th scope="col">Score</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">
                <a href="#record">A8</a>
              </th>
              <td>1</td>
            </tr>
          </tbody>
        </table>
      </TableScroll>,
    );
    const table = screen.getByRole("table") as HTMLTableElement;
    const head = table.tHead!;
    const top = vi.spyOn(table, "getBoundingClientRect");
    Object.defineProperty(table, "offsetHeight", { value: 600 });
    Object.defineProperty(head, "offsetTop", { value: 60 });
    Object.defineProperty(head, "offsetHeight", { value: 48 });
    function scrollToTop(y: number) {
      top.mockReturnValue(new DOMRect(0, y, 900, 600));
      window.dispatchEvent(new Event("scroll"));
    }
    scrollToTop(-40);
    expect(head.style.transform).toBe("");
    scrollToTop(-170);
    expect(head.style.transform).toBe("translateY(110px)");
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
    expect(screen.getByRole("rowheader")).toHaveTextContent("A8");
    scrollToTop(-1000);
    expect(head.style.transform).toBe("translateY(492px)");
    // Keyboard focus can move up a row before the browser emits scroll.
    top.mockReturnValue(new DOMRect(0, -130, 900, 600));
    screen.getByRole("link", { name: "A8" }).focus();
    expect(head.style.transform).toBe("translateY(70px)");
    unmount();
    scrollToTop(-170);
    expect(head.style.transform).toBe("");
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
  afterEach(() => {
    window.history.replaceState(null, "", "/");
    vi.restoreAllMocks();
  });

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

  it("adds the current record to the original filters and page", () => {
    pathname = "/conversations/17/";
    const list = "/conversations?labeled=by_me&source=uploaded&page=2";
    render(<RememberList name="conversations" href={list} />);
    render(<BackLink name="conversations" fallback="/conversations">Back</BackLink>);
    expect(screen.getByRole("link")).toHaveAttribute("href", list + "#record-17");
  });

  it("rejects a stored prefix that points outside the queue and names the current review", () => {
    pathname = "/review/18";
    window.sessionStorage.setItem("afp-list-address", JSON.stringify({ review: "/review/99" }));
    render(<BackLink name="review" fallback="/review">Back</BackLink>);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/review#record-18");
  });

  it("returns to the same record and height after it moves in the list", async () => {
    const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    const items = [listItem(7, "Synthetic A"), listItem(8, "Synthetic B")];
    const filters = context({ source: "uploaded" });
    const list = await conversationsScreen(client({ data: { items, total: 2 } }), filters);
    const first = render(<div onClick={(event) => event.preventDefault()}>{list}</div>);
    const link = screen.getByRole("link", { name: "Synthetic B" });
    vi.spyOn(link, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 125, 80, 30));
    fireEvent.click(link);
    expect(window.sessionStorage.getItem("afp-list-address")).toBe(
      JSON.stringify({ conversations: "/conversations?source=uploaded" }),
    );
    first.unmount();
    window.history.replaceState(null, "", "/conversations/?source=uploaded#record-8");
    const data = { items: [...items].reverse(), total: 2 };
    render(await conversationsScreen(client({ data }), filters));
    const returned = screen.getByRole("link", { name: "Synthetic B" });
    vi.spyOn(returned, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 75, 80, 30));
    await waitFor(() => expect(returned).toHaveFocus());
    expect(scroll).toHaveBeenCalledWith(0, -50);
  });

  it("announces a missing record without focusing another row", async () => {
    window.history.replaceState(null, "", "/conversations/?labeled=not_by_me#record-8");
    const data = { items: [listItem(7, "Synthetic A")], total: 1 };
    render(await conversationsScreen(client({ data }), context({ labeled: "not_by_me" })));
    expect(await screen.findByRole("status")).toHaveTextContent("no longer on this page");
    expect(screen.getByRole("link", { name: "Synthetic A" })).not.toHaveFocus();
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

describe("navigation by task", () => {
  it("shows the admin pages in named groups, each page once", () => {
    pathname = "/admin/agreement";
    render(<NavLinks items={navFor("admin")} />);
    const group = (name: string) =>
      within(screen.getByRole("list", { name })).getAllByRole("link").map((link) => link.textContent);
    expect(group("Collect")).toEqual(["Upload", "Chat"]);
    expect(group("Label and review")).toEqual(["Conversations", "Review"]);
    expect(group("Analyze")).toEqual(["Results", "Agreement", "Export"]);
    expect(group("Settings")).toEqual(["Taxonomy", "Models", "Safety"]);
    const links = screen.getAllByRole("link").map((link) => link.textContent);
    expect(links).toHaveLength(12);
    expect(new Set(links).size).toBe(12);
    expect(links[0]).toBe("Overview");
    expect(links.at(-1)).toBe("Method");
    expect(screen.getByRole("link", { name: "Agreement" })).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("link", { current: "page" })).toHaveLength(1);
  });

  it("leaves the list of pages to the sidebar on the overview", async () => {
    const api = { GET: async () => ({ data: ADMIN_FIXTURES.overview }) } as unknown as ApiClient;
    render(await adminOverviewScreen(api));
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Go to" })).toBeNull();
    // The links that remain lead to work that waits.
    expect(screen.getByRole("link", { name: "Open the review queue" })).toHaveAttribute("href", "/review");
  });

  it("keeps a short navigation without groups", () => {
    pathname = "/review";
    render(<NavLinks items={navFor("clinician")} />);
    expect(screen.getAllByRole("list")).toHaveLength(1);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Review",
      "Conversations",
      "Taxonomy",
      "Method",
    ]);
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

describe("permission to label and review", () => {
  it("distinguishes a refusal from a missing record and gives a way back to chat", async () => {
    const denied = client({ response: new Response(null, { status: 403 }) });
    const record = { ...context({}), params: { id: "4" } };
    for (const read of [
      conversationsScreen, labelingScreen, reviewQueueScreen, reviewScreen, taxonomyScreen, proposeScreen,
    ]) {
      const { unmount } = render(await read(denied, record));
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Who can use this page?");
      expect(screen.getByText(/Only clinicians and admins/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Go to chat" })).toHaveAttribute("href", "/chat");
      expect(screen.queryByRole("textbox")).toBeNull();
      unmount();
    }
  });

  it("still reports an absent record to a labeler", async () => {
    const absent = client({ response: new Response(null, { status: 404 }) });
    const record = { ...context({}), params: { id: "40" } };
    for (const read of [labelingScreen, reviewScreen]) {
      await expect(read(absent, record)).rejects.toThrow("not found");
    }
  });
});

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
        "This page shows 1 to 2.",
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

  it("asks for the page in the address and links to the newer and the older page", async () => {
    const items = Array.from({ length: PAGE_SIZE }, (_, index) => listItem(100 + index, "Cough"));
    const api = client({ data: { items, total: 2 * PAGE_SIZE + 4 } });
    render(await conversationsScreen(api, context({ labeled: "by_me", page: "2" })));

    expect(api.GET).toHaveBeenCalledWith("/api/v1/conversations", {
      params: {
        query: { labeled: "by_me", source: undefined, limit: PAGE_SIZE, offset: PAGE_SIZE },
      },
    });
    expect(screen.getByRole("table")).toHaveTextContent(
      `${2 * PAGE_SIZE + 4} conversations match the filter Labeled by you, the newest first. ` +
        `This page shows ${PAGE_SIZE + 1} to ${2 * PAGE_SIZE}.`,
    );
    const pages = screen.getByRole("navigation", { name: "Pages of the list" });
    expect(pages).toHaveTextContent("Page 2 of 3");
    // The first page has no page number in its address. The filter stays.
    expect(within(pages).getByRole("link", { name: "Newer conversations" })).toHaveAttribute(
      "href",
      "/conversations?labeled=by_me",
    );
    expect(within(pages).getByRole("link", { name: "Older conversations" })).toHaveAttribute(
      "href",
      "/conversations?labeled=by_me&page=3",
    );
    // A change of a filter leads to the first page of the new list.
    expect(screen.getByRole("link", { name: "Live chat" })).toHaveAttribute(
      "href",
      "/conversations?labeled=by_me&source=live_chat",
    );
    // The link back from a conversation returns to this page of the list.
    expect(JSON.parse(window.sessionStorage.getItem("afp-list-address") ?? "{}")).toEqual({
      conversations: "/conversations?labeled=by_me&page=2",
    });
  });

  it("offers only the link that leads somewhere on the first and on the last page", async () => {
    const items = [listItem(7, "Chest tightness")];
    const answer = { data: { items, total: PAGE_SIZE + 1 } };
    const { unmount } = render(await conversationsScreen(client(answer), context({})));
    let pages = screen.getByRole("navigation", { name: "Pages of the list" });
    expect(pages).toHaveTextContent("Page 1 of 2");
    expect(within(pages).getByRole("link", { name: "Older conversations" })).toHaveAttribute(
      "href",
      "/conversations?page=2",
    );
    expect(within(pages).queryByRole("link", { name: "Newer conversations" })).toBeNull();
    unmount();

    render(await conversationsScreen(client(answer), context({ page: "2" })));
    pages = screen.getByRole("navigation", { name: "Pages of the list" });
    expect(screen.getByRole("table")).toHaveTextContent(
      `This page shows ${PAGE_SIZE + 1} to ${PAGE_SIZE + 1}.`,
    );
    expect(within(pages).getByRole("link", { name: "Newer conversations" })).toHaveAttribute(
      "href",
      "/conversations",
    );
    expect(within(pages).queryByRole("link", { name: "Older conversations" })).toBeNull();
  });

  it("shows no page links for a list that fits on one page", async () => {
    const items = [listItem(7, "Chest tightness"), listItem(8, "Ankle sprain")];
    render(await conversationsScreen(client({ data: { items, total: 2 } }), context({})));
    expect(screen.getByRole("table")).toHaveTextContent("2 conversations, the newest first.");
    expect(screen.getByRole("table")).not.toHaveTextContent("This page shows");
    expect(screen.queryByRole("navigation", { name: "Pages of the list" })).toBeNull();
  });

  it("says so when the address names a page after the last one", async () => {
    const api = client({ data: { items: [], total: PAGE_SIZE + 4 } });
    render(await conversationsScreen(api, context({ source: "uploaded", page: "3" })));

    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/The list has no page 3\./)).toHaveTextContent(
      `The list has no page 3. ${PAGE_SIZE + 4} conversations match the filter Uploaded, ` +
        "and they fit on 2 pages. Show the newest conversations",
    );
    expect(screen.getByRole("link", { name: "Show the newest conversations" })).toHaveAttribute(
      "href",
      "/conversations?source=uploaded",
    );
  });

  it.each(["0", "-1", "1.5", "two", ""])(
    "reads the page value %j in the address as the first page",
    async (value) => {
      const api = client({ data: { items: [listItem(7, "Chest tightness")], total: 1 } });
      render(await conversationsScreen(api, context({ page: value })));
      expect(api.GET).toHaveBeenCalledWith("/api/v1/conversations", {
        params: { query: { labeled: "any", source: undefined, limit: PAGE_SIZE, offset: 0 } },
      });
    },
  );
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
