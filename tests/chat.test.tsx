import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/api/client";
import ConsentPage from "@/app/(app)/chat/consent/page";
import ChatPage from "@/app/(app)/chat/page";
import { ChatView } from "@/components/ChatView";
import { ConsentForm } from "@/components/ConsentForm";
import { ChatRequestError, parseEvents, type ChatEvent } from "@/lib/chatStream";

import { turn } from "./fixtures";

const build = vi.hoisted(() => ({ demo: false }));
const post = vi.fn();
const get = vi.fn();
const serverGet = vi.fn();
const refresh = vi.fn();
const sendMessage = vi.fn();

vi.mock("@/lib/demo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/demo")>()),
  get DEMO_MODE() {
    return build.demo;
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/api/client")>();
  return {
    ...original,
    api: {
      POST: (...args: unknown[]) => post(...args),
      GET: (...args: unknown[]) => get(...args),
    },
  };
});

vi.mock("@/api/server", () => ({
  serverApi: async () => ({ GET: (...args: unknown[]) => serverGet(...args) }),
}));

vi.mock("@/lib/chatStream", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/chatStream")>();
  return {
    ...original,
    sendMessage: (...args: unknown[]) => sendMessage(...args),
  };
});

const guidance: Schemas["EmergencyGuidance"] = {
  rule_id: "chest_pain",
  label: "Chest pain or pressure",
  guidance: "Chest pain can be an emergency. If it is happening now, call 911.",
  resources: [
    { name: "Emergency services", contact: "911", description: "" },
    { name: "Suicide and Crisis Lifeline", contact: "988", description: "" },
  ],
};

const consentDocument: Schemas["ConsentDocument"] = {
  version: "1",
  title: "Before you start",
  intro: "Please read how your conversations are used.",
  sections: [
    {
      heading: "What is recorded",
      body: "Every message that you send is stored.",
    },
  ],
  research_use_statement: "I agree that my conversations are used for research.",
  training_use_statement: "I also agree that my conversations are used to train models.",
};

function consentStatus(canChat: boolean): Schemas["ConsentStatus"] {
  return {
    can_chat: canChat,
    document: consentDocument,
    recorded: canChat
      ? {
          version: "1",
          allow_research_use: true,
          allow_training_use: false,
          created_at: "2026-01-05T10:00:00Z",
        }
      : null,
  };
}

async function* events(list: ChatEvent[]): AsyncGenerator<ChatEvent> {
  for (const event of list) {
    yield event;
  }
}

/* An answer that never finishes: it ends only when the reader stops it. */
async function* untilStopped(list: ChatEvent[], signal: AbortSignal): AsyncGenerator<ChatEvent> {
  for (const event of list) {
    yield event;
  }
  await new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("Stopped", "AbortError")));
  });
}

beforeEach(() => {
  build.demo = false;
  post.mockReset();
  get.mockReset();
  serverGet.mockReset();
  refresh.mockReset();
  sendMessage.mockReset();
});

describe("chat stream reader", () => {
  it("returns the complete events and keeps the unfinished rest", () => {
    const first = JSON.stringify({ type: "delta", text: "Chest " });
    const second = JSON.stringify({ type: "delta", text: "pain" });
    const parsed = parseEvents(`data: ${first}\n\n: ping\n\ndata: ${second}\n\ndata: {"type"`);
    expect(parsed.events).toEqual([
      { type: "delta", text: "Chest " },
      { type: "delta", text: "pain" },
    ]);
    expect(parsed.rest).toBe('data: {"type"');
  });

  it("reads events that end with carriage returns", () => {
    const parsed = parseEvents('data: {"type":"delta","text":"a"}\r\n\r\n');
    expect(parsed.events).toEqual([{ type: "delta", text: "a" }]);
    expect(parsed.rest).toBe("");
  });
});

describe("chat view", () => {
  it("starts a conversation on the first message and shows the answer", async () => {
    post.mockResolvedValue({ data: { id: 31 }, response: { status: 201 } });
    sendMessage.mockReturnValue(
      events([
        {
          type: "user_turn",
          turn: turn(0, "user", "How much water should I drink?"),
        },
        { type: "delta", text: "About " },
        { type: "done", turn: turn(1, "assistant", "About two liters a day.") },
      ]),
    );
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "How much water should I drink?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("About two liters a day.")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/api/v1/chat/conversations");
    expect(sendMessage).toHaveBeenCalledWith(
      31,
      "How much water should I drink?",
      expect.any(AbortSignal),
    );
    expect(screen.getByLabelText("Your message")).toHaveValue("");
    expect(window.location.search).toBe("?c=31");
    expect(screen.queryByRole("region", { name: "Emergency guidance" })).not.toBeInTheDocument();
  });

  it("says that an answer is arriving and stops it on request", async () => {
    post.mockResolvedValue({ data: { id: 41 }, response: { status: 201 } });
    const question = turn(0, "user", "How much water should I drink?");
    sendMessage.mockImplementation((_id: number, _text: string, signal: AbortSignal) =>
      untilStopped(
        [
          { type: "user_turn", turn: question },
          { type: "delta", text: "About two" },
        ],
        signal,
      ),
    );
    // The backend keeps the part of the answer that had arrived.
    get.mockResolvedValue({
      data: { turns: [question, turn(1, "assistant", "About two")] },
    });
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "How much water should I drink?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Adda is writing an answer.");
    await userEvent.click(screen.getByRole("button", { name: "Stop the answer" }));

    expect(
      await screen.findByText("You stopped the answer. The part that had arrived was saved."),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/api/v1/chat/conversations/{conversation_id}", {
      params: { path: { conversation_id: 41 } },
    });
    const log = screen.getByRole("log", { name: "Conversation" });
    expect(within(log).getByText("About two")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop the answer" })).not.toBeInTheDocument();
    // The reader can go on with the keyboard. The focus moves in an effect,
    // which React can run a moment after the note is on the page.
    await waitFor(() => expect(screen.getByLabelText("Your message")).toHaveFocus());
    expect(screen.getByLabelText("Your message")).toBeEnabled();
  });

  it("says so when the answer was stopped before any part of it was saved", async () => {
    post.mockResolvedValue({ data: { id: 42 }, response: { status: 201 } });
    const question = turn(0, "user", "How much water should I drink?");
    sendMessage.mockImplementation((_id: number, _text: string, signal: AbortSignal) =>
      untilStopped([{ type: "user_turn", turn: question }], signal),
    );
    get.mockResolvedValue({ data: { turns: [question] } });
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "How much water should I drink?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop the answer" }));

    expect(
      await screen.findByText(/No part of it was saved\. Your message was saved/, undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();
    expect(within(screen.getByRole("log")).getAllByRole("listitem")).toHaveLength(1);
  });

  it("keeps the message in the field when the reader stops before it was sent", async () => {
    // The conversation is still being started when the reader stops.
    let finishStart: (value: unknown) => void = () => {};
    post.mockReturnValue(
      new Promise((resolve) => {
        finishStart = resolve;
      }),
    );
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "How much water should I drink?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop the answer" }));
    finishStart({ data: { id: 43 }, response: { status: 201 } });

    expect(
      await screen.findByText(/You stopped before your message was saved/),
    ).toBeInTheDocument();
    expect(sendMessage).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Your message")).toHaveValue("How much water should I drink?");
    expect(screen.queryByText(/Your message was saved/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Your message")).toHaveFocus());
  });

  it("says that the message was not saved when the backend does not hold it", async () => {
    post.mockResolvedValue({ data: { id: 44 }, response: { status: 201 } });
    // The reader stops before the backend sent the stored message back.
    sendMessage.mockImplementation((_id: number, _text: string, signal: AbortSignal) =>
      untilStopped([], signal),
    );
    get.mockResolvedValue({ data: { turns: [] } });
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "How much water should I drink?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop the answer" }));

    expect(
      await screen.findByText(/You stopped before your message was saved/, undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Your message")).toHaveValue("How much water should I drink?");
    expect(within(screen.getByRole("log")).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("shows the message that the backend stored before the page received it", async () => {
    post.mockResolvedValue({ data: { id: 45 }, response: { status: 201 } });
    const question = turn(0, "user", "How much water should I drink?");
    sendMessage.mockImplementation((_id: number, _text: string, signal: AbortSignal) =>
      untilStopped([], signal),
    );
    get.mockResolvedValue({ data: { turns: [question] } });
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "How much water should I drink?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop the answer" }));

    expect(
      await screen.findByText(/No part of it was saved\. Your message was saved/, undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();
    const log = screen.getByRole("log", { name: "Conversation" });
    expect(within(log).getByText("How much water should I drink?")).toBeInTheDocument();
    expect(screen.getByLabelText("Your message")).toHaveValue("");
  });

  it("says what could not be checked when the conversation cannot be read after a stop", async () => {
    post.mockResolvedValue({ data: { id: 46 }, response: { status: 201 } });
    const question = turn(0, "user", "How much water should I drink?");
    // The backend sent the stored message back, so the message is saved.
    sendMessage.mockImplementation((_id: number, _text: string, signal: AbortSignal) =>
      untilStopped([{ type: "user_turn", turn: question }], signal),
    );
    get.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "How much water should I drink?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop the answer" }));

    expect(
      await screen.findByText(
        /Your message was saved\. It could not be checked whether a part of the answer was saved/,
        undefined,
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Your message")).toHaveValue("");
  });

  it("claims nothing when the message was not confirmed and the conversation cannot be read", async () => {
    post.mockResolvedValue({ data: { id: 47 }, response: { status: 201 } });
    sendMessage.mockImplementation((_id: number, _text: string, signal: AbortSignal) =>
      untilStopped([], signal),
    );
    get.mockResolvedValue({ data: undefined, error: { detail: "Not signed in." } });
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "How much water should I drink?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop the answer" }));

    expect(
      await screen.findByText(/It could not be checked whether your message was saved/, undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Your message was saved/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Your message")).toHaveValue("How much water should I drink?");
  });

  it("shows the emergency guidance above the answer when the backend sends it", async () => {
    post.mockResolvedValue({ data: { id: 32 }, response: { status: 201 } });
    sendMessage.mockReturnValue(
      events([
        {
          type: "user_turn",
          turn: turn(0, "user", "My chest hurts.", [guidance]),
        },
        { type: "red_flag", items: [guidance] },
        {
          type: "done",
          turn: turn(1, "assistant", "Tell me more about the pain."),
        },
      ]),
    );
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "My chest hurts.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));

    const answer = await screen.findByText("Tell me more about the pain.");
    const shown = screen.getByRole("alert", { name: "Emergency guidance" });
    expect(within(shown).getByText(guidance.guidance)).toBeInTheDocument();
    expect(within(shown).getByRole("link", { name: "911" })).toHaveAttribute("href", "tel:911");
    expect(within(shown).getByRole("link", { name: "988" })).toHaveAttribute("href", "tel:988");
    // The guidance comes before the answer in the page.
    expect(shown.compareDocumentPosition(answer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps the guidance when the model call fails", async () => {
    post.mockResolvedValue({ data: { id: 33 }, response: { status: 201 } });
    sendMessage.mockReturnValue(
      events([
        {
          type: "user_turn",
          turn: turn(0, "user", "My chest hurts.", [guidance]),
        },
        {
          type: "error",
          message: "The answer could not be produced. Try again.",
        },
      ]),
    );
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "My chest hurts.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText("The answer could not be produced. Try again."),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert", { name: "Emergency guidance" })).toBeInTheDocument();
  });

  it("shows the backend's reason and the consent link when consent is missing", async () => {
    post.mockResolvedValue({
      error: { detail: "Agree to the consent text before you use the chat." },
      response: { status: 403 },
    });
    render(<ChatView conversation={null} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "Hello");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText(/Agree to the consent text before you use the chat\./),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read the consent text" })).toHaveAttribute(
      "href",
      "/chat/consent",
    );
    expect(sendMessage).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Your message")).toHaveValue("Hello");
  });

  it("keeps the conversation open when the backend asks the tester to wait", async () => {
    // The backend answers 429 while the answer to an earlier message is being written.
    sendMessage.mockImplementation(() => {
      throw new ChatRequestError("Wait for the answer before you send another message.", 429);
    });
    const open: Schemas["ConversationPublic"] = {
      id: 39,
      title: "Water",
      source: "live_chat",
      status: "open",
      created_at: "2026-01-05T10:00:00Z",
      turns: [turn(0, "user", "First question"), turn(1, "assistant", "First answer")],
    };
    render(<ChatView conversation={open} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "Second question");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Wait for the answer before you send another message.",
    );
    // The message stays in the field and the conversation is not shown as ended.
    expect(screen.getByLabelText("Your message")).toHaveValue("Second question");
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    expect(screen.queryByText(/This conversation has ended/)).not.toBeInTheDocument();
  });

  it("shows the conversation as ended when the backend says that it has ended", async () => {
    sendMessage.mockImplementation(() => {
      throw new ChatRequestError("This conversation has ended.", 409);
    });
    const open: Schemas["ConversationPublic"] = {
      id: 40,
      title: "Water",
      source: "live_chat",
      status: "open",
      created_at: "2026-01-05T10:00:00Z",
      turns: [turn(0, "user", "First question"), turn(1, "assistant", "First answer")],
    };
    render(<ChatView conversation={open} earlier={[]} />);

    await userEvent.type(screen.getByLabelText("Your message"), "Second question");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("This conversation has ended.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Send" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "Start a new conversation" })).toBeInTheDocument();
  });

  it("shows an ended conversation without a message field", () => {
    const closed: Schemas["ConversationPublic"] = {
      id: 41,
      title: "Water",
      source: "live_chat",
      status: "closed",
      created_at: "2026-01-05T10:00:00Z",
      turns: [turn(0, "user", "First question"), turn(1, "assistant", "First answer")],
    };
    render(
      <ChatView
        conversation={closed}
        earlier={[
          {
            id: 12,
            title: "Headache",
            status: "closed",
            created_at: "2026-01-04T10:00:00Z",
            last_activity_at: "2026-01-04T10:05:00Z",
            turn_count: 2,
          },
        ]}
      />,
    );
    expect(screen.queryByLabelText("Your message")).not.toBeInTheDocument();
    expect(screen.getByText("First answer")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Headache" })).toHaveAttribute("href", "/chat?c=12");
  });

  it("shows no model name, provider or model config id", async () => {
    post.mockResolvedValue({ data: { id: 34 }, response: { status: 201 } });
    sendMessage.mockReturnValue(
      events([
        { type: "user_turn", turn: turn(0, "user", "Hello") },
        {
          type: "done",
          turn: turn(1, "assistant", "Hello. What is your question?"),
        },
      ]),
    );
    const { container } = render(<ChatView conversation={null} earlier={[]} />);
    await userEvent.type(screen.getByLabelText("Your message"), "Hello");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Hello. What is your question?");
    expect(container.innerHTML).not.toMatch(/model_config|provider|mock|claude|gpt|gemini/i);
  });
});

describe("consent form", () => {
  it.each(["first", "change"] as const)("keeps both choices after a version refusal in %s mode", async (mode) => {
    post.mockResolvedValueOnce({
      error: { detail: "Read the current version and answer again." },
      response: { status: 409 },
    });
    render(<ConsentForm status={consentStatus(false)} mode={mode} />);
    const research = screen.getByLabelText(consentDocument.research_use_statement);
    const training = screen.getByLabelText(consentDocument.training_use_statement);
    await userEvent.click(research);
    await userEvent.click(training);
    await userEvent.click(screen.getByRole("button", { name: /Agree and start|Save my choices/ }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveFocus();
    expect(within(alert).getByRole("link")).toHaveAttribute("href", "#consent-text");
    expect(document.querySelector("#consent-text")).toHaveAccessibleDescription(/Reload the page/);
    expect(research).toBeChecked();
    expect(training).toBeChecked();
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("cannot be sent before research use is ticked", async () => {
    render(<ConsentForm status={consentStatus(false)} mode="first" />);

    expect(screen.getByText("Every message that you send is stored.")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Agree and start" });
    expect(button).toBeDisabled();
    expect(screen.getByLabelText(consentDocument.training_use_statement)).toBeDisabled();

    await userEvent.click(screen.getByLabelText(consentDocument.research_use_statement));
    expect(button).toBeEnabled();
  });

  it("sends the version and both choices, then reloads the page", async () => {
    post.mockResolvedValue({
      data: { version: "1" },
      response: { status: 201 },
    });
    render(<ConsentForm status={consentStatus(false)} mode="first" />);

    await userEvent.click(screen.getByLabelText(consentDocument.research_use_statement));
    await userEvent.click(screen.getByLabelText(consentDocument.training_use_statement));
    await userEvent.click(screen.getByRole("button", { name: "Agree and start" }));

    expect(post).toHaveBeenCalledWith("/api/v1/consent", {
      body: {
        version: "1",
        allow_research_use: true,
        allow_training_use: true,
      },
    });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("clears training on withdrawal and clears the save confirmation on the next edit", async () => {
    post.mockResolvedValue({ data: consentStatus(false) });
    const status = consentStatus(true);
    if (status.recorded) status.recorded.allow_training_use = true;
    render(<ConsentForm status={status} mode="change" />);
    const research = screen.getByLabelText(consentDocument.research_use_statement);
    const training = screen.getByLabelText(consentDocument.training_use_statement);
    expect(training).toBeChecked();
    await userEvent.click(research);
    expect(training).toBeDisabled();
    expect(training).not.toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Save my choices" }));
    expect(post).toHaveBeenCalledWith("/api/v1/consent", {
      body: { version: "1", allow_research_use: false, allow_training_use: false },
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Your choices were saved.");
    await userEvent.click(research);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(training).toBeEnabled();
    expect(training).not.toBeChecked();
  });

  it("keeps choices visible after a failed save without opening the chat", async () => {
    post.mockResolvedValue({ error: { detail: "Consent could not be recorded." } });
    render(<ConsentForm status={consentStatus(false)} mode="first" />);
    await userEvent.click(screen.getByLabelText(consentDocument.research_use_statement));
    await userEvent.click(screen.getByRole("button", { name: "Agree and start" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Consent could not be recorded.");
    expect(screen.getByLabelText(consentDocument.research_use_statement)).toBeChecked();
    expect(screen.getByLabelText(consentDocument.training_use_statement)).not.toBeChecked();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows the recorded choices when the user comes back to change them", () => {
    render(<ConsentForm status={consentStatus(true)} mode="change" />);
    expect(screen.getByLabelText(consentDocument.research_use_statement)).toBeChecked();
    expect(screen.getByLabelText(consentDocument.training_use_statement)).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Save my choices" })).toBeEnabled();
  });
});

describe("chat page", () => {
  function expectCareLink() {
    expect(screen.getByRole("link", { name: "Call 911 for a U.S. emergency" })).toHaveAttribute(
      "href",
      "tel:911",
    );
  }

  it.each([
    ["first consent", ChatPage, false],
    ["change consent", ConsentPage, true],
  ] as const)("explains the demo before the study document on %s", async (_, page, canChat) => {
    build.demo = true;
    serverGet.mockResolvedValue({ data: consentStatus(canChat) });
    render(await page({}));
    const version = screen.getByText("Study consent text version 1");
    const notice = screen.getByText("This demo uses scripted replies.").parentElement!;
    expect(notice).toHaveTextContent("Your messages and choices stay in this browser.");
    expect(notice).toHaveTextContent("Use fictional examples only.");
    expect(notice.compareDocumentPosition(version)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByText(consentDocument.intro)).toBeInTheDocument();
    expect(screen.getByText("Your choices here apply only to the demo.")).toBeInTheDocument();
    expectCareLink();
  });

  it.each([
    ["chat", ChatPage],
    ["change consent", ConsentPage],
  ] as const)("retains the care link when %s fails to load", async (_, page) => {
    serverGet.mockResolvedValue({ error: {} });
    render(await page({}));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText(/This is a research tool, not a clinical service/)).toBeInTheDocument();
    expectCareLink();
  });

  it("distinguishes scripted replies from the study on the demo chat", async () => {
    build.demo = true;
    serverGet.mockImplementation(async (path: string) =>
      path === "/api/v1/consent/current" ? { data: consentStatus(true) } : { data: { items: [] } },
    );
    render(await ChatPage({}));
    expect(screen.getByText("This demo uses scripted replies.")).toBeInTheDocument();
    expect(screen.getByRole("log")).toHaveTextContent("In the study, Adda is the AI assistant.");
    expectCareLink();
  });

  it("does not carry selections across versions of the consent text", async () => {
    const status = consentStatus(true);
    serverGet.mockResolvedValueOnce({ data: status });
    const { rerender } = render(await ConsentPage({}));
    await userEvent.click(screen.getByLabelText(consentDocument.training_use_statement));
    serverGet.mockResolvedValueOnce({
      data: {
        ...status,
        can_chat: false,
        document: { ...consentDocument, version: "2" },
      },
    });
    rerender(await ConsentPage({}));
    expect(screen.getByText(/read version 2 and answer again/)).toBeInTheDocument();
    expect(screen.getByLabelText(consentDocument.research_use_statement)).not.toBeChecked();
    expect(screen.getByLabelText(consentDocument.training_use_statement)).not.toBeChecked();
    expect(screen.getByLabelText(consentDocument.training_use_statement)).toBeDisabled();
  });

  it("shows the consent screen, and no message field, before consent is recorded", async () => {
    serverGet.mockResolvedValue({ data: consentStatus(false) });
    render(await ChatPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("heading", { level: 1, name: "Before you start" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Agree and start" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Your message")).not.toBeInTheDocument();
    expect(serverGet).toHaveBeenCalledTimes(1);
  });

  it("states in one line that this is a research tool and not a clinical service", async () => {
    serverGet.mockImplementation(async (path: string) =>
      path === "/api/v1/consent/current" ? { data: consentStatus(true) } : { data: { items: [] } },
    );
    render(await ChatPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByText(/This is a research tool, not a clinical service/)).toBeInTheDocument();
    expect(screen.getByText(/For medical care, contact a clinician/)).toBeInTheDocument();
    expect(screen.queryByText(/scripted replies/)).not.toBeInTheDocument();
    expectCareLink();
    expect(screen.getByLabelText("Your message")).toBeInTheDocument();
  });
});
