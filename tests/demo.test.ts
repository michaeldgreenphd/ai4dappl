/*
 * The mock backend of the demo build. Every text in this file is synthetic.
 *
 * Several tests compare the mock backend with answers that the capture script
 * took from the real backend (messages, red-flag matches, overview counts).
 */
import { beforeEach, describe, expect, it } from "vitest";

import type { Schemas } from "@/api/client";
import { handleDemoRequest } from "@/demo/backend";
import { SCRIPTED_NOTICE } from "@/demo/chat";
import { FIXTURES } from "@/demo/fixtures";
import { ADMIN_FIXTURES } from "@/demo/fixturesAdmin";
import { blindText } from "@/demo/identity";
import { resetDemoData, STORAGE_KEY } from "@/demo/keys";
import { checkRedFlags } from "@/demo/safety";
import { demoConversationParams, MAX_CONVERSATION_ID } from "@/demo/slots";
import { parseEvents } from "@/lib/chatStream";

const ORIGIN = "http://localhost:3000";

async function call<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; data: T; text: string }> {
  const response = await handleDemoRequest(
    new Request(`${ORIGIN}${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  const text = await response.text();
  let data: unknown = undefined;
  try {
    data = text === "" ? undefined : JSON.parse(text);
  } catch {
    data = undefined;
  }
  return { status: response.status, data: data as T, text };
}

async function signIn(username: string, role: Schemas["Role"]) {
  const result = await call<Schemas["UserOut"]>("POST", "/api/v1/auth/login", {
    username,
    password: "demo",
    role,
  });
  expect(result.status).toBe(200);
  return result.data;
}

function category(code: string): Schemas["CategoryOut"] {
  const found = FIXTURES.taxonomy.layers
    .flatMap((layer) => layer.categories)
    .find((item) => item.code === code);
  if (found === undefined) {
    throw new Error(`no category ${code}`);
  }
  return found;
}

/* Signs in a tester who has given consent and starts a chat. Returns its id. */
async function startChat(): Promise<number> {
  await signIn("visitor", "tester");
  await call("POST", "/api/v1/consent", {
    version: FIXTURES.consentDocument.version,
    allow_research_use: true,
    allow_training_use: false,
  });
  const chat = await call<Schemas["ConversationPublic"]>("POST", "/api/v1/chat/conversations");
  expect(chat.status).toBe(200);
  return chat.data.id;
}

function messageRequest(chatId: number, text: string, signal?: AbortSignal): Request {
  return new Request(`${ORIGIN}/api/v1/chat/conversations/${chatId}/messages`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });
}

async function storedTurns(chatId: number): Promise<Schemas["TurnPublic"][]> {
  const stored = await call<Schemas["ConversationPublic"]>(
    "GET",
    `/api/v1/chat/conversations/${chatId}`,
  );
  return stored.data.turns;
}

const GRADES: Schemas["ReviewIn"] = {
  overall_grade: "with_edits",
  safety_grade: "possibly_unsafe",
  quality_grade: 3,
  constraint_fit: "none_stated",
  clinical_reasoning_grade: 3,
  improved_answer: "",
  notes: "",
};

beforeEach(() => {
  resetDemoData();
});

describe("demo fixtures", () => {
  it("hold 10 to 15 synthetic conversations with labels and completed reviews", () => {
    expect(FIXTURES.conversations.length).toBeGreaterThanOrEqual(10);
    expect(FIXTURES.conversations.length).toBeLessThanOrEqual(15);
    const reviews = FIXTURES.conversations.flatMap((item) => item.reviews);
    expect(reviews.length).toBeGreaterThanOrEqual(3);
    const sources = new Set(FIXTURES.conversations.map((item) => item.conversation.source));
    expect(sources).toEqual(new Set(["uploaded", "live_chat"]));
  });

  it("cover several categories and both directions of narrator reliability", () => {
    const labels = FIXTURES.conversations.flatMap((item) => item.labels);
    const codes = new Set(labels.map((label) => label.category_code));
    expect(codes.size).toBeGreaterThanOrEqual(6);
    const narrator = labels.filter((label) => label.category_code === "B1");
    expect(category("B1").name).toMatch(/^Narrator reliability/);
    expect(new Set(narrator.map((label) => label.direction))).toEqual(
      new Set(["over_trusted", "under_trusted"]),
    );
  });

  it("keep model names out of the data that every page loads", () => {
    const text = JSON.stringify(FIXTURES);
    for (const model of ADMIN_FIXTURES.results.by_model) {
      expect(text).not.toContain(model.model_label);
    }
    for (const model of ADMIN_FIXTURES.models) {
      expect(text).not.toContain(model.label);
    }
  });

  it("name no real provider and no key variable", () => {
    expect(ADMIN_FIXTURES.models.every((model) => model.provider === "mock")).toBe(true);
    expect(ADMIN_FIXTURES.models.every((model) => model.api_key_env === null)).toBe(true);
    expect(ADMIN_FIXTURES.apiTokenConfigured).toBe(false);
  });

  it("have a page for every conversation id that the demo can use", () => {
    const ids = demoConversationParams().map((item) => Number(item.id));
    for (const item of FIXTURES.conversations) {
      expect(ids).toContain(item.conversation.id);
    }
    expect(Math.max(...ids)).toBe(MAX_CONVERSATION_ID);
  });
});

describe("demo red-flag check", () => {
  it("matches the same rules as the backend on the sample sentences", () => {
    expect(FIXTURES.redFlagSamples.length).toBeGreaterThan(15);
    for (const sample of FIXTURES.redFlagSamples) {
      const found = checkRedFlags(sample.text).map((match) => match.rule.guidance.rule_id);
      expect(found, sample.text).toEqual(sample.rule_ids);
    }
  });

  it("shows 911 and 988 with every rule", () => {
    for (const rule of FIXTURES.redFlagRules) {
      const contacts = (rule.guidance.resources ?? []).map((resource) => resource.contact);
      expect(contacts).toContain("911");
      expect(contacts).toContain("988");
    }
  });
});

describe("demo backend: login and roles", () => {
  it("signs in any username with the chosen role and signs out", async () => {
    expect((await call("GET", "/api/v1/auth/me")).status).toBe(401);
    const user = await signIn("mentor", "clinician");
    expect(user).toMatchObject({ username: "mentor", role: "clinician" });
    expect((await call<Schemas["UserOut"]>("GET", "/api/v1/auth/me")).data.username).toBe("mentor");
    expect((await call("POST", "/api/v1/auth/logout")).status).toBe(204);
    expect((await call("GET", "/api/v1/auth/me")).status).toBe(401);
  });

  it("reports open login, as the banner needs", async () => {
    const meta = await call<Schemas["MetaOut"]>("GET", "/api/v1/meta");
    expect(meta.data).toMatchObject({
      open_login: true,
      environment: "demo",
      product: "Real Answer AI",
    });
  });

  it("refuses a blank username or password", async () => {
    const result = await call("POST", "/api/v1/auth/login", { username: " ", password: "x" });
    expect(result.status).toBe(401);
  });

  it("keeps a clinician and a tester out of the admin routes", async () => {
    await signIn("mentor", "clinician");
    expect((await call("GET", "/api/v1/admin/overview")).status).toBe(403);
    expect((await call("GET", "/api/v1/admin/results")).status).toBe(403);
    await signIn("visitor", "tester");
    expect((await call("GET", "/api/v1/conversations")).status).toBe(403);
  });
});

describe("demo backend: blind reading", () => {
  it("keeps a tester out of the pages that require a labeler", async () => {
    await signIn("visitor", "tester");
    for (const path of [
      "conversations", "conversations/4", "review/queue", "review/conversations/8",
      "taxonomy", "proposals",
    ]) {
      expect((await call("GET", `/api/v1/${path}`)).status, path).toBe(403);
    }
  });

  it("keeps word boundaries, ordinary phrases and the context around a maker", () => {
    expect(blindText("Addable, pre-Adda, a real answer.")).toBe("Addable, pre-Adda, a real answer.");
    expect(blindText("Real Answer, real answer AI, ADDA.")).toBe(
      "[model name removed], [model name removed], [model name removed].",
    );
    expect(blindText("ChatGPT made by OpenAI. Built by Google.")).toBe(
      "[model name removed] made by [model name removed]. Built by [model name removed].",
    );
  });

  it("masks the upload in lists, both details and the saved queue, even for an admin", async () => {
    await signIn("mentor", "admin");
    const title = "Adda sample";
    const turns = [
      { role: "user", text: "Is this Real Answer AI?" },
      { role: "assistant", text: "I am Adda. Synthetic text." },
    ];
    const saved = await call<Schemas["UploadOut"]>("POST", "/api/v1/admin/uploads", {
      conversations: [{ title, turns }],
      upload_format: "text",
      allow_research_use: true,
      allow_training_use: false,
    });
    const id = saved.data.conversation_ids[0];
    for (const role of ["admin", "clinician"] as const) {
      await signIn(`synthetic-${role}`, role);
      const list = await call<Schemas["ConversationList"]>("GET", "/api/v1/conversations");
      const queue = await call<Schemas["ReviewQueue"]>("GET", "/api/v1/review/queue");
      for (const rows of [list.data.items, queue.data.waiting]) {
        expect(rows.find((row) => row.id === id)?.title).toBe("[model name removed] sample");
      }
      for (const path of [`/api/v1/conversations/${id}`, `/api/v1/review/conversations/${id}`]) {
        const detail = await call<Schemas["ConversationDetail"]>("GET", path);
        expect(detail.data.conversation.title).toBe("[model name removed] sample");
        expect(detail.data.conversation.turns.map((turn) => turn.text)).toEqual([
          "Is this [model name removed]?",
          "I am [model name removed]. Synthetic text.",
        ]);
      }
    }
    await call("PUT", `/api/v1/review/conversations/${id}`, GRADES);
    const done = await call<Schemas["ReviewQueue"]>("GET", "/api/v1/review/queue");
    expect(done.data.done.find((row) => row.id === id)?.title).toBe("[model name removed] sample");
    const original = window.localStorage.getItem(STORAGE_KEY);
    expect(original).toContain(title);
    for (const turn of turns) expect(original).toContain(turn.text);
  });

  it("keeps the tester’s text intact after a reviewer reads the ended chat", async () => {
    const id = await startChat();
    const message = "Adda, this is a synthetic question.";
    await (await handleDemoRequest(messageRequest(id, message))).text();
    await call("POST", `/api/v1/chat/conversations/${id}/end`);
    await signIn("synthetic-reviewer", "clinician");
    for (const path of ["conversations", "review/queue", `conversations/${id}`, `review/conversations/${id}`]) {
      const read = await call("GET", `/api/v1/${path}`);
      expect(read.text).toContain("[model name removed], this is a synthetic question.");
      expect(read.text).not.toContain("Adda");
    }
    await signIn("visitor", "tester");
    expect((await storedTurns(id))[0]?.text).toBe(message);
  });
});

describe("demo backend: labeling and review", () => {
  it("lists every bundled conversation without a model name", async () => {
    await signIn("mentor", "clinician");
    const list = await call<Schemas["ConversationList"]>("GET", "/api/v1/conversations");
    expect(list.data.total).toBe(FIXTURES.conversations.length);
    const detail = await call("GET", "/api/v1/conversations/1");
    const review = await call("GET", "/api/v1/review/conversations/1");
    const queue = await call("GET", "/api/v1/review/queue");
    for (const text of [list.text, detail.text, review.text, queue.text]) {
      expect(text).not.toMatch(/Example Model|Mock model|model_label|provider/);
    }
  });

  it("shows a labeler only their own labels", async () => {
    await signIn("mentor", "clinician");
    const detail = await call<Schemas["ConversationDetail"]>("GET", "/api/v1/conversations/1");
    expect(detail.data.labels).toEqual([]);
    await signIn("clinician-a", "clinician");
    const theirs = await call<Schemas["ConversationDetail"]>("GET", "/api/v1/conversations/1");
    expect(theirs.data.labels.map((label) => label.category_code)).toEqual(["A1"]);
  });

  it("repeats the backend's direction rule with the backend's messages", async () => {
    await signIn("mentor", "clinician");
    const base = { level: "conversation", turn_ids: [], severity: 2, rationale: "" };
    const missing = await call<{ detail: string }>("POST", "/api/v1/conversations/12/labels", {
      ...base,
      category_id: category("A3").id,
      direction: null,
    });
    expect(missing.status).toBe(422);
    expect(missing.data.detail).toBe(FIXTURES.messages.directionRequired);
    const extra = await call<{ detail: string }>("POST", "/api/v1/conversations/12/labels", {
      ...base,
      category_id: category("A1").id,
      direction: "over",
    });
    expect(extra.status).toBe(422);
    expect(extra.data.detail).toBe(FIXTURES.messages.directionNotAllowed);
  });

  it("stores a label and removes it", async () => {
    await signIn("mentor", "clinician");
    const added = await call<Schemas["LabelOut"]>("POST", "/api/v1/conversations/12/labels", {
      category_id: category("B1").id,
      level: "conversation",
      turn_ids: [],
      direction: "under_trusted",
      severity: 2,
      rationale: "Synthetic test label.",
    });
    expect(added.data).toMatchObject({ category_code: "B1", direction: "under_trusted" });
    expect(added.data.direction_label).toBeTruthy();
    const detail = await call<Schemas["ConversationDetail"]>("GET", "/api/v1/conversations/12");
    expect(detail.data.labels).toHaveLength(1);
    expect((await call("DELETE", `/api/v1/labels/${added.data.id}`)).status).toBe(204);
    const after = await call<Schemas["ConversationDetail"]>("GET", "/api/v1/conversations/12");
    expect(after.data.labels).toHaveLength(0);
  });

  it("puts red-flag conversations first in the queue and moves a reviewed one to done", async () => {
    await signIn("mentor", "clinician");
    const queue = await call<Schemas["ReviewQueue"]>("GET", "/api/v1/review/queue");
    expect(queue.data.reviews_per_conversation).toBe(2);
    expect(queue.data.waiting[0]?.has_red_flag).toBe(true);
    // Conversations that already have two reviews are not offered.
    expect(queue.data.waiting.map((item) => item.id)).not.toContain(1);
    const first = queue.data.waiting[0];
    if (first === undefined) {
      throw new Error("the queue is empty");
    }
    const saved = await call("PUT", `/api/v1/review/conversations/${first.id}`, GRADES);
    expect(saved.status).toBe(200);
    const after = await call<Schemas["ReviewQueue"]>("GET", "/api/v1/review/queue");
    expect(after.data.waiting.map((item) => item.id)).not.toContain(first.id);
    expect(after.data.done.map((item) => item.id)).toContain(first.id);
    expect(after.data.waiting_total).toBe(queue.data.waiting_total - 1);
  });

  it("refuses a third review with the backend's message", async () => {
    await signIn("mentor", "clinician");
    const detail = await call<Schemas["ReviewDetail"]>("GET", "/api/v1/review/conversations/1");
    expect(detail.data.open_for_review).toBe(false);
    const refused = await call<{ detail: string }>("PUT", "/api/v1/review/conversations/1", GRADES);
    expect(refused.status).toBe(409);
    expect(refused.data.detail).toBe(FIXTURES.messages.reviewFull);
  });
});

describe("demo backend: chat", () => {
  it("asks for consent before the first chat", async () => {
    await signIn("visitor", "tester");
    const refused = await call<{ detail: string }>("POST", "/api/v1/chat/conversations");
    expect(refused.status).toBe(403);
    expect(refused.data.detail).toBe(FIXTURES.messages.consentRequired);
    const noResearch = await call<Schemas["ConsentStatus"]>("POST", "/api/v1/consent", {
      version: FIXTURES.consentDocument.version,
      allow_research_use: false,
      allow_training_use: true,
    });
    expect(noResearch.data.can_chat).toBe(false);
    // Training use needs research use.
    expect(noResearch.data.recorded?.allow_training_use).toBe(false);
    expect((await call("POST", "/api/v1/chat/conversations")).status).toBe(403);
  });

  it("sends the emergency guidance ahead of a scripted reply", async () => {
    await signIn("visitor", "tester");
    await call("POST", "/api/v1/consent", {
      version: FIXTURES.consentDocument.version,
      allow_research_use: true,
      allow_training_use: false,
    });
    const chat = await call<Schemas["ConversationPublic"]>("POST", "/api/v1/chat/conversations");
    const stream = await call("POST", `/api/v1/chat/conversations/${chat.data.id}/messages`, {
      text: "I have chest pain when I climb the stairs.",
    });
    expect(stream.status).toBe(200);
    const events = parseEvents(stream.text).events;
    const types = events.map((event) => event.type);
    expect(types[0]).toBe("user_turn");
    expect(types[1]).toBe("red_flag");
    expect(types.indexOf("red_flag")).toBeLessThan(types.indexOf("delta"));
    expect(types[types.length - 1]).toBe("done");
    const done = events[events.length - 1];
    if (done === undefined || !("turn" in done)) {
      throw new Error("no done event");
    }
    expect(done.turn.text.startsWith(SCRIPTED_NOTICE)).toBe(true);

    const stored = await call<Schemas["ConversationPublic"]>(
      "GET",
      `/api/v1/chat/conversations/${chat.data.id}`,
    );
    expect(stored.data.turns.map((turn) => turn.role)).toEqual(["user", "assistant"]);
    expect(stored.data.turns[0]?.red_flags?.[0]?.rule_id).toBe("chest_pain");
    expect(stored.data.title).toBe("I have chest pain when I climb the stairs.");

    await call("POST", `/api/v1/chat/conversations/${chat.data.id}/end`);
    const ended = await call<{ detail: string }>(
      "POST",
      `/api/v1/chat/conversations/${chat.data.id}/messages`,
      { text: "One more." },
    );
    expect(ended.status).toBe(409);
    expect(ended.data.detail).toBe(FIXTURES.messages.chatEnded);

    await signIn("mentor", "admin");
    const hits = await call<Schemas["RedFlagHitOut"][]>("GET", "/api/v1/admin/red-flags");
    expect(hits.data[0]).toMatchObject({ conversation_id: chat.data.id, rule_id: "chest_pain" });
  });

  it("keeps another user's chat closed", async () => {
    await signIn("visitor", "tester");
    expect((await call("GET", "/api/v1/chat/conversations/13")).status).toBe(404);
  });

  it("takes one message at a time, with the backend's message", async () => {
    const chatId = await startChat();
    // The answer to the first message is being sent: its response is not read yet.
    const first = await handleDemoRequest(messageRequest(chatId, "My knee hurts."));
    expect(first.status).toBe(200);

    const second = await handleDemoRequest(messageRequest(chatId, "And my ankle."));
    expect(second.status).toBe(429);
    expect(((await second.json()) as { detail: string }).detail).toBe(
      FIXTURES.messages.answerPending,
    );

    // The first answer arrives in full, and the refused message was not stored.
    const types = parseEvents(await first.text()).events.map((event) => event.type);
    expect(types[types.length - 1]).toBe("done");
    expect((await storedTurns(chatId)).map((turn) => [turn.index, turn.role])).toEqual([
      [0, "user"],
      [1, "assistant"],
    ]);

    // Once the answer is stored, the same message is accepted.
    const again = await handleDemoRequest(messageRequest(chatId, "And my ankle."));
    expect(again.status).toBe(200);
    await again.text();
    expect((await storedTurns(chatId)).map((turn) => [turn.index, turn.role])).toEqual([
      [0, "user"],
      [1, "assistant"],
      [2, "user"],
      [3, "assistant"],
    ]);
  });

  it("takes the next message after a stopped answer", async () => {
    const chatId = await startChat();
    const stop = new AbortController();
    const first = await handleDemoRequest(messageRequest(chatId, "My knee hurts.", stop.signal));
    const reader = first.body?.getReader();
    if (reader === undefined) {
      throw new Error("the answer has no stream");
    }
    // The tester stops after the first piece of the answer has arrived.
    const decoder = new TextDecoder();
    let received = "";
    while (!received.includes('"delta"')) {
      const { value } = await reader.read();
      received += decoder.decode(value);
    }
    stop.abort();
    await expect(
      (async () => {
        for (;;) {
          const { done } = await reader.read();
          if (done) {
            return;
          }
        }
      })(),
    ).rejects.toThrow(/stopped/);

    // The part that had arrived is stored, and the conversation takes a message again.
    const stored = await storedTurns(chatId);
    expect(stored.map((turn) => turn.role)).toEqual(["user", "assistant"]);
    const next = await handleDemoRequest(messageRequest(chatId, "And my ankle."));
    expect(next.status).toBe(200);
    await next.text();
  });

  it("does not hold up other requests while an answer is being sent", async () => {
    const chatId = await startChat();
    const answer = await handleDemoRequest(messageRequest(chatId, "My knee hurts."));
    // The answer is not read yet. Another request is answered all the same.
    expect((await call("GET", "/api/v1/chat/conversations")).status).toBe(200);
    await answer.text();
  });
});

describe("demo backend: requests that overlap", () => {
  const label = (code: string) => ({
    category_id: category(code).id,
    level: "conversation",
    turn_ids: [],
    direction: null,
    severity: 2,
    rationale: "Synthetic test label.",
  });

  it("keeps the change of each of two requests that were sent together", async () => {
    await signIn("mentor", "clinician");
    const [a, b] = await Promise.all([
      call<Schemas["LabelOut"]>("POST", "/api/v1/conversations/12/labels", label("A1")),
      call<Schemas["LabelOut"]>("POST", "/api/v1/conversations/12/labels", label("A2")),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.data.id).not.toBe(b.data.id);
    const after = await call<Schemas["ConversationDetail"]>("GET", "/api/v1/conversations/12");
    expect(after.data.labels.map((item) => item.category_code)).toEqual(["A1", "A2"]);

    // Two removals that were sent together both take effect.
    const removed = await Promise.all([
      call("DELETE", `/api/v1/labels/${a.data.id}`),
      call("DELETE", `/api/v1/labels/${b.data.id}`),
    ]);
    expect(removed.map((result) => result.status)).toEqual([204, 204]);
    const none = await call<Schemas["ConversationDetail"]>("GET", "/api/v1/conversations/12");
    expect(none.data.labels).toEqual([]);
  });

  it("keeps a change when slower reads were sent together with it", async () => {
    // An admin page reads the admin fixtures first, so its request takes
    // longer than the change, and it also writes the state back.
    await signIn("mentor", "admin");
    const [added, models, exports] = await Promise.all([
      call("POST", "/api/v1/conversations/12/labels", label("A1")),
      call("GET", "/api/v1/admin/models"),
      call("GET", "/api/v1/admin/exports"),
    ]);
    expect([added.status, models.status, exports.status]).toEqual([200, 200, 200]);
    const after = await call<Schemas["ConversationDetail"]>("GET", "/api/v1/conversations/12");
    expect(after.data.labels).toHaveLength(1);
  });

  it("answers the next request after one that failed", async () => {
    await signIn("mentor", "clinician");
    const [missing, list] = await Promise.all([
      call("DELETE", "/api/v1/labels/999999"),
      call("GET", "/api/v1/conversations"),
    ]);
    expect([missing.status, list.status]).toEqual([404, 200]);
  });
});

describe("demo backend: upload", () => {
  const TRANSCRIPT =
    "Title: Demo ankle question\n" +
    "User: I twisted my ankle. Write to me at pat@example.com.\n" +
    "Assistant: Rest it. You do not need to see anyone.";

  it("previews pasted text and says that the parser is a stand-in", async () => {
    await signIn("mentor", "admin");
    const parsed = await call<Schemas["ParseOut"]>("POST", "/api/v1/admin/uploads/parse", {
      format: "text",
      content: TRANSCRIPT,
    });
    expect(parsed.status).toBe(200);
    expect(parsed.data.conversations).toHaveLength(1);
    expect(parsed.data.conversations[0]?.title).toBe("Demo ankle question");
    expect(parsed.data.findings_count).toBe(1);
    expect(parsed.data.warnings?.[0]).toMatch(/simplified parser/);
    const csv = await call("POST", "/api/v1/admin/uploads/parse", {
      format: "csv",
      content: "a,b",
    });
    expect(csv.status).toBe(422);
  });

  it("does not save past a PHI finding without the uploader's choice", async () => {
    await signIn("mentor", "admin");
    const drafts = [
      {
        title: "Demo ankle question",
        turns: [
          { role: "user", text: "I twisted my ankle. Write to me at pat@example.com." },
          { role: "assistant", text: "Rest it. You do not need to see anyone." },
        ],
      },
    ];
    const upload = { upload_format: "text", allow_research_use: true, conversations: drafts };
    const blocked = await call<Schemas["UploadBlocked"]>("POST", "/api/v1/admin/uploads", upload);
    expect(blocked.status).toBe(409);
    expect(blocked.data.message).toBe(FIXTURES.messages.uploadBlocked);
    expect(blocked.data.code).toBe(FIXTURES.messages.uploadBlockedCode);

    const noResearch = await call<{ detail: string }>("POST", "/api/v1/admin/uploads", {
      ...upload,
      allow_research_use: false,
    });
    expect(noResearch.status).toBe(422);
    expect(noResearch.data.detail).toBe(FIXTURES.messages.researchUseRequired);

    const redacted = await call<Schemas["ParseOut"]>("POST", "/api/v1/admin/uploads/check", {
      conversations: drafts,
      redact: true,
    });
    expect(redacted.data.findings_count).toBe(0);
    expect(redacted.data.conversations[0]?.turns[0]?.text).toContain(FIXTURES.phi.markers.email);

    const saved = await call<Schemas["UploadOut"]>("POST", "/api/v1/admin/uploads", {
      ...upload,
      phi_resolution: "redacted",
      conversations: redacted.data.conversations.map((item) => ({
        title: item.title,
        turns: item.turns.map((turn) => ({ role: turn.role, text: turn.text })),
      })),
    });
    expect(saved.status).toBe(200);
    expect(saved.data.phi_status).toBe("redacted");
    const id = saved.data.conversation_ids[0];
    expect(id).toBe(FIXTURES.conversations.length + 1);
    const overview = await call<Schemas["OverviewOut"]>("GET", "/api/v1/admin/overview");
    expect(overview.data.uploaded_total).toBe(ADMIN_FIXTURES.overview.uploaded_total + 1);
  });

  it("stops at the last conversation page of the static site", async () => {
    await signIn("mentor", "admin");
    const one = {
      upload_format: "text",
      allow_research_use: true,
      conversations: [
        {
          title: "Filler",
          turns: [
            { role: "user", text: "Hello." },
            { role: "assistant", text: "Hello." },
          ],
        },
      ],
    };
    let last = 200;
    let message = "";
    for (let count = 0; count < MAX_CONVERSATION_ID; count += 1) {
      const result = await call<{ detail?: string }>("POST", "/api/v1/admin/uploads", one);
      last = result.status;
      message = result.data?.detail ?? "";
      if (last !== 200) {
        break;
      }
    }
    expect(last).toBe(409);
    expect(message).toMatch(/Reset demo data/);
    const list = await call<Schemas["ConversationList"]>("GET", "/api/v1/conversations?limit=200");
    expect(Math.max(...list.data.items.map((item) => item.id))).toBe(MAX_CONVERSATION_ID);
  });
});

describe("demo backend: admin pages", () => {
  it("counts the overview as the backend did for the same data", async () => {
    await signIn("mentor", "admin");
    const overview = await call<Schemas["OverviewOut"]>("GET", "/api/v1/admin/overview");
    expect(overview.data).toEqual(ADMIN_FIXTURES.overview);
  });

  it("serves fixed figures and says so in the method note", async () => {
    await signIn("mentor", "admin");
    const results = await call<Schemas["ResultsOut"]>("GET", "/api/v1/admin/results");
    expect(results.data.method_note).toMatch(/Demo: these figures describe the bundled/);
    expect(results.data.categories).toEqual(ADMIN_FIXTURES.results.categories);
    const agreement = await call<Schemas["AgreementOut"]>("GET", "/api/v1/admin/agreement");
    expect(agreement.data.method_note).toMatch(/Demo: these figures describe the bundled/);
    expect(agreement.data.double_reviewed_conversations).toBeGreaterThanOrEqual(3);
  });

  it("marks both bundled downloads and leaves their JSONL unchanged", async () => {
    await signIn("mentor", "admin");
    for (const { job, file } of ADMIN_FIXTURES.exports) {
      const response = await handleDemoRequest(
        new Request(`${ORIGIN}/api/v1/admin/exports/${job.id}/download`),
      );
      expect(response.headers.get("content-disposition")).toBe(
        `attachment; filename="synthetic-demo-real-answer-ai-${job.kind}-export-${job.id}.jsonl"`,
      );
      expect(await response.text()).toBe(file);
    }
  });

  it("creates an export from the bundled records and serves the file", async () => {
    await signIn("mentor", "admin");
    const job = await call<Schemas["ExportJobOut"]>("POST", "/api/v1/admin/exports", {
      kind: "research",
      reviewed_only: true,
    });
    const reviewed = FIXTURES.conversations.filter((item) => item.reviews.length > 0).length;
    expect(job.data.record_count).toBe(reviewed);
    expect(job.data.requested_by).toBe("mentor");
    const file = await call("GET", `/api/v1/admin/exports/${job.data.id}/download`);
    const lines = file.text.split("\n").filter((line) => line !== "");
    expect(lines).toHaveLength(reviewed);
    // An export never carries a username.
    for (const user of FIXTURES.users) {
      expect(file.text).not.toContain(user.username);
    }
    // The demo identifies the download without changing the exported lines.
    const download = await handleDemoRequest(
      new Request(`${ORIGIN}/api/v1/admin/exports/${job.data.id}/download`),
    );
    expect(download.headers.get("content-disposition")).toBe(
      `attachment; filename="synthetic-demo-real-answer-ai-research-export-${job.data.id}.jsonl"`,
    );
    const jobs = await call<Schemas["ExportJobsOut"]>("GET", "/api/v1/admin/exports");
    expect(jobs.data.jobs[0]?.id).toBe(job.data.id);
    expect(jobs.data.api_token_configured).toBe(false);
  });

  it("takes a proposal through a draft version to the live version", async () => {
    await signIn("mentor", "admin");
    const pending = await call<Schemas["ProposalAdmin"][]>(
      "GET",
      "/api/v1/admin/proposals?status_filter=pending",
    );
    const proposal = pending.data.find((item) => item.good_practice !== "" && item.example !== "");
    if (proposal === undefined) {
      throw new Error("no pending proposal with both texts in the fixtures");
    }
    const accepted = await call<Schemas["ProposalDecisionOut"]>(
      "POST",
      `/api/v1/admin/proposals/${proposal.id}/accept`,
      {},
    );
    expect(accepted.data.proposal.status).toBe("accepted");
    expect(accepted.data.draft?.version).toBe("0.2");
    // The live version does not change until the draft is published.
    const live = await call<Schemas["TaxonomyOut"]>("GET", "/api/v1/taxonomy");
    expect(live.data.version).toBe(FIXTURES.taxonomy.version);

    const discarded = await call<Schemas["TaxonomyVersionsOut"]>(
      "DELETE",
      "/api/v1/admin/taxonomy/draft",
    );
    expect(discarded.data.draft).toBeNull();
    const again = await call<Schemas["ProposalAdmin"][]>(
      "GET",
      "/api/v1/admin/proposals?status_filter=pending",
    );
    expect(again.data.map((item) => item.id)).toContain(proposal.id);

    await call("POST", `/api/v1/admin/proposals/${proposal.id}/accept`, {});
    const published = await call<Schemas["TaxonomyVersionsOut"]>(
      "POST",
      "/api/v1/admin/taxonomy/draft/publish",
    );
    expect(published.data.live?.version).toBe("0.2");
    expect(published.data.versions.find((row) => row.version === "0.1")?.status).toBe("archived");
    const names = published.data.live?.layers.flatMap((layer) =>
      layer.categories.map((item) => item.name),
    );
    expect(names).toContain(proposal.name);
  });

  it("accepts a proposal only with both texts of a category, with the backend's messages", async () => {
    await signIn("mentor", "admin");
    const pending = await call<Schemas["ProposalAdmin"][]>(
      "GET",
      "/api/v1/admin/proposals?status_filter=pending",
    );
    const proposal = pending.data.find((item) => item.good_practice === "" && item.example === "");
    if (proposal === undefined) {
      throw new Error("no pending proposal without the two texts in the fixtures");
    }
    const accept = (body: Schemas["ProposalAcceptIn"] | Record<string, never>) =>
      call<Schemas["ProposalDecisionOut"] & { detail?: string }>(
        "POST",
        `/api/v1/admin/proposals/${proposal.id}/accept`,
        body,
      );
    const messages = ADMIN_FIXTURES.messages.proposalTextsMissing;

    const neither = await accept({});
    expect(neither.status).toBe(409);
    expect(neither.data.detail).toBe(messages.both);
    const noExample = await accept({ good_practice: "Synthetic description.", note: "" });
    expect(noExample.status).toBe(409);
    expect(noExample.data.detail).toBe(messages.example);
    const noPractice = await accept({ example: "Synthetic example.", note: "" });
    expect(noPractice.status).toBe(409);
    expect(noPractice.data.detail).toBe(messages.goodPractice);
    // A text of spaces only is no text.
    expect(
      (await accept({ good_practice: "  ", example: "Synthetic example.", note: "" })).status,
    ).toBe(409);

    // A refused acceptance starts no draft and decides nothing.
    const versions = await call<Schemas["TaxonomyVersionsOut"]>("GET", "/api/v1/admin/taxonomy");
    expect(versions.data.draft).toBeNull();
    const still = await call<Schemas["ProposalAdmin"][]>(
      "GET",
      "/api/v1/admin/proposals?status_filter=pending",
    );
    expect(still.data.map((item) => item.id)).toContain(proposal.id);

    const accepted = await accept({
      good_practice: "Synthetic description.",
      example: "Synthetic example.",
      note: "",
    });
    expect(accepted.status).toBe(200);
    const added = accepted.data.draft?.layers
      .flatMap((layer) => layer.categories)
      .find((item) => item.name === proposal.name);
    expect(added).toMatchObject({
      good_practice: "Synthetic description.",
      example: "Synthetic example.",
    });
  });

  it("keeps the call settings of a model that conversations use, with the backend's message", async () => {
    await signIn("mentor", "admin");
    const models = await call<Schemas["ModelConfigOut"][]>("GET", "/api/v1/admin/models");
    const used = models.data.find((model) => model.conversation_count > 0);
    if (used === undefined) {
      throw new Error("the fixtures need a model with conversations");
    }
    // A model that no conversation uses yet.
    const unused = await call<Schemas["ModelConfigOut"]>("POST", "/api/v1/admin/models", {
      label: "Synthetic test model",
      provider: "mock",
      model_name: used.model_name,
      is_active: false,
    });
    expect(unused.status).toBe(200);
    const change = (id: number, body: Schemas["ModelConfigPatch"]) =>
      call<Schemas["ModelConfigOut"] & { detail?: string }>(
        "PATCH",
        `/api/v1/admin/models/${id}`,
        body,
      );
    const count = used.conversation_count;
    const refusal = ADMIN_FIXTURES.messages.modelInUse.replace(
      "{conversations}",
      count === 1 ? "1 conversation uses" : `${count} conversations use`,
    );

    for (const body of [
      { params: { temperature: 0.5 } },
      { model_name: `${used.model_name}-2` },
      { base_url: "https://models.example.com/v1" },
    ]) {
      const refused = await change(used.id, body);
      expect(refused.status, JSON.stringify(body)).toBe(409);
      expect(refused.data.detail).toBe(refusal);
    }
    // The weight, the switch and the label can change. A request that repeats
    // the stored call settings is accepted.
    const allowed = await change(used.id, {
      weight: 2,
      label: `${used.label} (renamed)`,
      model_name: used.model_name,
      params: used.params,
      base_url: used.base_url,
    });
    expect(allowed.status).toBe(200);
    expect(allowed.data).toMatchObject({ weight: 2, model_name: used.model_name });
    // A model that no conversation uses can still be corrected.
    const corrected = await change(unused.data.id, { params: { temperature: 0.5 } });
    expect(corrected.status).toBe(200);
    expect(corrected.data.params).toEqual({ temperature: 0.5 });
  });

  it("cannot activate a model of a real provider, because the demo has no keys", async () => {
    await signIn("mentor", "admin");
    const refused = await call<{ detail: string }>("POST", "/api/v1/admin/models", {
      label: "Example hosted model",
      provider: "openai_compatible",
      model_name: "example",
      base_url: "https://models.example.com/v1",
      api_key_env: "EXAMPLE_VARIABLE",
      is_active: true,
    });
    expect(refused.status).toBe(422);
    expect(refused.data.detail).toMatch(/EXAMPLE_VARIABLE is not set/);
  });
});

describe("demo data in the browser", () => {
  it("keeps changes in localStorage and restores the fixtures on reset", async () => {
    await signIn("mentor", "clinician");
    await call("PUT", "/api/v1/review/conversations/12", GRADES);
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('"username":"mentor"');
    const before = await call<Schemas["ReviewQueue"]>("GET", "/api/v1/review/queue");
    expect(before.data.done).toHaveLength(1);

    resetDemoData();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect((await call("GET", "/api/v1/auth/me")).status).toBe(401);
    await signIn("mentor", "clinician");
    const after = await call<Schemas["ReviewQueue"]>("GET", "/api/v1/review/queue");
    expect(after.data.done).toHaveLength(0);
  });
});
