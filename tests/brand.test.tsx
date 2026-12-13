/*
 * The two names that people read: the product, Real Answer AI, and its chat
 * assistant, Adda. Every text in this file is synthetic.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/api/client";
import { modelsScreen } from "@/app/(app)/admin/models/screen";
import { AppShell } from "@/components/AppShell";
import { ChatView } from "@/components/ChatView";
import { LoginScreen } from "@/components/LoginScreen";
import { speakerName, Transcript } from "@/components/Transcript";
import { Wordmark } from "@/components/Wordmark";
import { ASSISTANT_NAME, PRODUCT_NAME } from "@/lib/brand";
import { navFor } from "@/lib/roles";

import { turn } from "./fixtures";

vi.mock("next/navigation", () => ({
  usePathname: () => "/chat",
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
}));

const OLD_NAME = ["AI", "for", "People"].join(" ");

/* Every text file under a folder. */
function filesUnder(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const file = path.join(folder, name);
    if (statSync(file).isDirectory()) {
      return filesUnder(file);
    }
    return /\.(ts|tsx|css|md|json|mjs|py|yml)$/.test(name) ? [file] : [];
  });
}

describe("the product name", () => {
  it("is Real Answer AI, with its last word set apart in the wordmark", () => {
    expect(PRODUCT_NAME).toBe("Real Answer AI");
    const { container } = render(<Wordmark />);
    // The name reads as one name, and "AI" stands in its own element.
    expect(container).toHaveTextContent(/^Real Answer AI$/);
    expect(screen.getByText("AI")).toHaveClass("last");
  });

  it("is the heading of the login page, with one sentence on the purpose", () => {
    render(<LoginScreen openLogin={false} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Real Answer AI$/);
    expect(
      screen.getByText("A research tool for studying how AI chatbots answer health questions."),
    ).toBeInTheDocument();
    // The login page does not name the assistant: clinicians and admins sign in here too.
    expect(screen.queryByText(new RegExp(ASSISTANT_NAME))).toBeNull();
  });

  it("stands above the navigation of every signed-in page", () => {
    const user: Schemas["UserOut"] = { id: 1, username: "researcher-a", role: "clinician" };
    render(
      <AppShell user={user} openLogin={false}>
        <h1>Synthetic page</h1>
      </AppShell>,
    );
    const sidebar = screen.getByRole("complementary");
    expect(
      within(sidebar)
        .getByText(/^Real Answer$/)
        .closest("p"),
    ).toHaveTextContent(/^Real Answer AI$/);
  });

  it("is in the title of every page", async () => {
    const { metadata } = await import("@/app/layout");
    expect(metadata.title).toEqual({ default: "Real Answer AI", template: "%s | Real Answer AI" });
  });

  it("has replaced the earlier name in every file of the repo", () => {
    const root = path.resolve(import.meta.dirname, "..");
    const folders = ["src", "tests", "e2e", "scripts", "docs", ".github"];
    const files = [
      ...folders.flatMap((folder) => filesUnder(path.join(root, folder))),
      ...["README.md", "AGENTS.md", "package.json"].map((name) => path.join(root, name)),
    ];
    expect(files.length).toBeGreaterThan(100);
    const found = files.filter((file) => readFileSync(file, "utf8").includes(OLD_NAME));
    // The decision that records the rename names the earlier name once.
    expect(found.map((file) => path.relative(root, file))).toEqual(["docs/DECISIONS.md"]);
  });
});

describe("the assistant's name", () => {
  const question = turn(0, "user", "How much water should I drink?");
  const answer = turn(1, "assistant", "About two liters a day for most adults.");
  const chat: Schemas["ConversationPublic"] = {
    id: 41,
    title: "Water",
    source: "live_chat",
    status: "open",
    created_at: "2026-01-05T10:00:00Z",
    turns: [question, answer],
  };

  it("is Adda", () => {
    expect(ASSISTANT_NAME).toBe("Adda");
  });

  it("is the speaker of every answer on the chat page", () => {
    render(<ChatView conversation={chat} earlier={[]} />);
    const turns = within(screen.getByRole("log", { name: "Conversation" })).getAllByRole(
      "listitem",
    );
    expect(turns.map((item) => item.querySelector("p")?.textContent)).toEqual(["You", "Adda"]);
    expect(screen.queryByText("Assistant")).toBeNull();
  });

  it("is introduced as an AI assistant behind which different models answer", () => {
    render(<ChatView conversation={null} earlier={[]} />);
    expect(screen.getByRole("log", { name: "Conversation" })).toHaveTextContent(
      "Describe what is going on in your own words. Adda, the AI assistant of this study, " +
        "answers. Different AI models answer as Adda, and the study does not show which one.",
    );
  });

  it("stands for an answer that is missing", () => {
    const empty = { ...chat, turns: [question, turn(1, "assistant", "")] };
    render(<ChatView conversation={empty} earlier={[]} />);
    expect(screen.getByText("Adda gave no answer to this message.")).toBeInTheDocument();
  });

  it("does not appear on the labeling and review pages", () => {
    // An uploaded conversation comes from another chatbot, and a reviewer
    // does not learn the source of a conversation.
    expect(speakerName("assistant")).toBe("Assistant");
    expect(speakerName("user")).toBe("Patient");
    render(<Transcript turns={[question, answer]} />);
    expect(screen.getByText("Assistant")).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(ASSISTANT_NAME))).toBeNull();
  });

  it("is named to an admin where the models are set", async () => {
    const api = { GET: vi.fn().mockResolvedValue({ data: [] }) } as never;
    render(await modelsScreen(api));
    expect(screen.getByText(/In the chat every model answers as Adda\./)).toBeInTheDocument();
    const chatLink = navFor("admin").find((item) => item.href === "/chat");
    expect(chatLink?.about).toBe("Ask Adda a health question as a tester would.");
    // A tester's navigation keeps the plain name of the page.
    expect(navFor("tester")).toEqual([
      { href: "/chat", label: "Chat" },
      { href: "/method", label: "Method" },
    ]);
  });
});
