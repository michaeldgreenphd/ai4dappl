/*
 * The mock backend of the demo build.
 *
 * The demo build is a static site with no backend. The typed client sends
 * every request here instead (src/api/client.ts). This file answers from the
 * bundled fixtures, which the capture script wrote from the real backend's
 * answers, and keeps the visitor's changes in localStorage.
 *
 * This is the one place in the frontend that repeats rules of the backend
 * (who may read what, the direction rule of a two-sided category, consent
 * before chat, one chat message at a time, two reviews per conversation, the
 * two texts that a category needs, the fixed call settings of a model that
 * conversations use). It exists only so that the demo can be clicked through. The backend stays the source of every rule: the
 * messages and the red-flag rules are copied from its answers, and
 * tests/demo.test.ts compares this file with them. The full application never
 * loads this file.
 *
 * The route table is typed against the generated API types. A path that the
 * contract does not have, or an answer of the wrong shape, fails the type
 * check.
 */
import type { Schemas } from "@/api/client";
import type { paths } from "@/api/schema";

import { replyChunks, scriptedReply } from "./chat";
import { FIXTURES } from "./fixtures";
import { blindConversation, blindText } from "./identity";
import { STORAGE_KEY } from "./keys";
import { alone, tryHold } from "./locks";
import { checkRedFlags } from "./safety";
import { MAX_CONVERSATION_ID } from "./slots";
import { loadState, saveState, shiftDates } from "./state";
import type {
  AdminState,
  DemoState,
  StoredConversation,
  StoredLabel,
  StoredProposal,
  StoredReview,
} from "./types";
import { checkDrafts, parseUpload, titleFrom, UploadError } from "./upload";

type Method = "get" | "post" | "put" | "patch" | "delete";

/* "GET /api/v1/meta" and so on, for every operation of the contract. */
type RouteKey = {
  [P in keyof paths]: {
    [M in Method]: undefined extends paths[P][M] ? never : `${Uppercase<M>} ${P}`;
  }[Method];
}[keyof paths];

type OperationOf<K> = K extends `${infer M} ${infer P}`
  ? P extends keyof paths
    ? Lowercase<M> extends keyof paths[P]
      ? paths[P][Lowercase<M>]
      : never
    : never
  : never;

type JsonOf<R> = R extends { content: { "application/json": infer J } } ? J : undefined;
type SuccessCode = 200 | 201 | 204;
type SuccessOf<K> =
  OperationOf<K> extends { responses: infer R }
    ? { [C in keyof R & SuccessCode]: JsonOf<R[C]> }[keyof R & SuccessCode]
    : never;
type BodyOf<K> =
  OperationOf<K> extends {
    requestBody: { content: { "application/json": infer B } };
  }
    ? B
    : undefined;

type Context<K> = {
  state: DemoState;
  body: BodyOf<K>;
  /* The path parameters, in the order of the path. */
  params: string[];
  query: URLSearchParams;
};
type Handler<K> = (context: Context<K>) => SuccessOf<K> | Promise<SuccessOf<K>>;
type Routes = { [K in RouteKey]?: Handler<K> };

type User = Schemas["UserOut"];
type Role = Schemas["Role"];
type Category = Schemas["CategoryOut"];

const MESSAGES = FIXTURES.messages;
const SETTINGS = FIXTURES.settings;

/* Held while one request reads the stored state, changes it and writes it. */
const STATE_LOCK = `${STORAGE_KEY}:state`;
/* Held from a chat message until its answer is stored or stopped. */
const answerLock = (conversationId: number): string => `${STORAGE_KEY}:answer:${conversationId}`;
const MINUTE_MS = 60 * 1000;
const WEEK_MS = 7 * 24 * 60 * MINUTE_MS;

const FULL_MESSAGE =
  `The demo holds at most ${MAX_CONVERSATION_ID} conversations. ` +
  'Choose "Reset demo data" at the top of the page to start again.';
export const FIXED_FIGURES_NOTE =
  "Demo: these figures describe the bundled synthetic conversations. They do not change " +
  "when you label, review or upload in the demo.";

/* A refusal with a status code. The body has the shape of the backend's. */
class DemoError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`demo backend refused the request with ${status}`);
  }
}

function refuse(status: number, detail: string): never {
  throw new DemoError(status, { detail });
}

function nowIso(): string {
  return new Date().toISOString();
}

function newId(state: DemoState): number {
  state.nextId += 1;
  return state.nextId;
}

function time(value: string): number {
  return Date.parse(value);
}

/* ---- who is asking ---- */

function currentUser(state: DemoState): User {
  const user = state.users.find((item) => item.id === state.sessionUserId);
  if (user === undefined) {
    refuse(401, "Sign in to continue.");
  }
  return user;
}

function requireRole(state: DemoState, ...roles: Role[]): User {
  const user = currentUser(state);
  if (!roles.includes(user.role)) {
    refuse(403, "Your current role cannot use this page.");
  }
  return user;
}

const labeler = (state: DemoState): User => requireRole(state, "admin", "clinician");
const admin = (state: DemoState): User => requireRole(state, "admin");

async function adminState(state: DemoState): Promise<AdminState> {
  if (state.admin === null) {
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    const fixtures = shiftDates(ADMIN_FIXTURES, state.dateShiftMs);
    state.admin = {
      versions: fixtures.taxonomyVersions,
      models: fixtures.models,
      systemPrompts: fixtures.systemPrompts,
      exports: fixtures.exports,
    };
  }
  return state.admin;
}

/* ---- conversations ---- */

function reviewsOf(state: DemoState, conversationId: number): StoredReview[] {
  return state.reviews.filter((review) => review.conversation_id === conversationId);
}

function hasHit(state: DemoState, conversationId: number): boolean {
  return state.redFlagHits.some((hit) => hit.conversation_id === conversationId);
}

/* Uploaded conversations, and live chats that have an answer and have ended
 * or had no message for a while. */
function isReady(item: StoredConversation): boolean {
  const { conversation } = item;
  if (conversation.source === "uploaded") {
    return true;
  }
  const idleSince = Date.now() - SETTINGS.chatIdleCloseMinutes * MINUTE_MS;
  return (
    conversation.turns.some((turn) => turn.role === "assistant") &&
    (conversation.status === "closed" || time(item.last_activity_at) < idleSince)
  );
}

function readyConversation(state: DemoState, id: string | undefined): StoredConversation {
  const item = state.conversations.find((entry) => entry.conversation.id === Number(id));
  if (item === undefined || !isReady(item)) {
    refuse(404, "This conversation does not exist.");
  }
  return item;
}

function ownChat(state: DemoState, user: User, id: string | undefined): StoredConversation {
  const item = state.conversations.find(
    (entry) =>
      entry.conversation.id === Number(id) &&
      entry.conversation.source === "live_chat" &&
      entry.owner_id === user.id,
  );
  if (item === undefined) {
    refuse(404, "This conversation does not exist.");
  }
  return item;
}

function nextConversationId(state: DemoState): number {
  const id = Math.max(0, ...state.conversations.map((item) => item.conversation.id)) + 1;
  if (id > MAX_CONVERSATION_ID) {
    refuse(409, FULL_MESSAGE);
  }
  return id;
}

/* A copy without the keys that only the mock backend keeps. */
function without<T extends object, K extends keyof T>(value: T, ...keys: K[]): Omit<T, K> {
  const copy = { ...value };
  for (const key of keys) {
    Reflect.deleteProperty(copy, key);
  }
  return copy;
}

const labelOut = (label: StoredLabel): Schemas["LabelOut"] => without(label, "labeler_id");
const reviewOut = (review: StoredReview): Schemas["ReviewOut"] => without(review, "reviewer_id");

function myLabels(state: DemoState, conversationId: number, userId: number): StoredLabel[] {
  return state.labels
    .filter((label) => label.conversation_id === conversationId && label.labeler_id === userId)
    .sort((a, b) => a.id - b.id);
}

function summary(
  state: DemoState,
  item: StoredConversation,
  userId: number,
): Schemas["ConversationSummary"] {
  const { conversation } = item;
  return {
    id: conversation.id,
    title: blindText(conversation.title),
    source: conversation.source,
    created_at: conversation.created_at,
    turn_count: conversation.turns.length,
    has_red_flag: hasHit(state, conversation.id),
    my_label_count: myLabels(state, conversation.id, userId).length,
    my_review_done: reviewsOf(state, conversation.id).some(
      (review) => review.reviewer_id === userId,
    ),
  };
}

function queueItem(
  state: DemoState,
  item: StoredConversation,
  userId: number,
): Schemas["ReviewQueueItem"] {
  const reviews = reviewsOf(state, item.conversation.id);
  const mine = reviews.find((review) => review.reviewer_id === userId);
  return {
    id: item.conversation.id,
    title: blindText(item.conversation.title),
    turn_count: item.conversation.turns.length,
    has_red_flag: hasHit(state, item.conversation.id),
    has_other_review: reviews.some((review) => review.reviewer_id !== userId),
    my_label_count: myLabels(state, item.conversation.id, userId).length,
    reviewed_at: mine?.updated_at ?? null,
  };
}

function openFor(state: DemoState, conversationId: number, userId: number): boolean {
  const reviews = reviewsOf(state, conversationId);
  return (
    reviews.some((review) => review.reviewer_id === userId) ||
    reviews.length < SETTINGS.reviewsPerConversation
  );
}

/* Stores the red-flag hits of a user turn and returns the guidance to show. */
function recordRedFlags(
  state: DemoState,
  conversationId: number,
  turnIndex: number,
  text: string,
): Schemas["EmergencyGuidance"][] {
  const matches = checkRedFlags(text);
  for (const match of matches) {
    state.redFlagHits.push({
      id: newId(state),
      conversation_id: conversationId,
      turn_index: turnIndex,
      rule_id: match.rule.guidance.rule_id,
      label: match.rule.guidance.label,
      matched_text: match.matched,
      created_at: nowIso(),
    });
  }
  return matches.map((match) => match.rule.guidance);
}

/* ---- consent ---- */

function consentStatus(state: DemoState, user: User): Schemas["ConsentStatus"] {
  const records = state.consents.filter((item) => item.user_id === user.id);
  const recorded = records[records.length - 1]?.record ?? null;
  const document = FIXTURES.consentDocument;
  return {
    document,
    recorded,
    can_chat:
      recorded !== null && recorded.version === document.version && recorded.allow_research_use,
  };
}

function requireChatConsent(state: DemoState, user: User): void {
  if (!consentStatus(state, user).can_chat) {
    refuse(403, MESSAGES.consentRequired);
  }
}

/* ---- taxonomy ---- */

function categoriesOf(taxonomy: Schemas["TaxonomyOut"]): { category: Category; layer: string }[] {
  return taxonomy.layers.flatMap((layer) =>
    layer.categories.map((category) => ({ category, layer: layer.code })),
  );
}

function nextVersion(version: string): string {
  const parts = version.split(".").map(Number);
  parts[parts.length - 1] = (parts[parts.length - 1] ?? 0) + 1;
  return parts.join(".");
}

const proposalOut = (proposal: StoredProposal): Schemas["ProposalOut"] =>
  without(proposal, "proposer_id", "proposed_by");
const proposalAdmin = (proposal: StoredProposal): Schemas["ProposalAdmin"] =>
  without(proposal, "proposer_id");

function findProposal(state: DemoState, id: string | undefined): StoredProposal {
  const proposal = state.proposals.find((item) => item.id === Number(id));
  if (proposal === undefined) {
    refuse(404, "This proposal does not exist.");
  }
  if (proposal.status !== "pending") {
    refuse(409, `This proposal was already ${proposal.status}.`);
  }
  return proposal;
}

async function versionsOut(state: DemoState): Promise<Schemas["TaxonomyVersionsOut"]> {
  const { versions } = await adminState(state);
  return { live: state.live, draft: state.draft, versions };
}

/* ---- models ---- */

function unusableReason(
  model: Pick<Schemas["ModelConfigOut"], "provider" | "base_url" | "api_key_env">,
  keyMissing: string,
): string | null {
  if (model.provider === "mock") {
    return null;
  }
  if (model.provider === "openai_compatible" && !model.base_url) {
    return "An OpenAI-compatible model needs a base URL.";
  }
  if (!model.api_key_env) {
    return "This provider needs the name of the environment variable that holds its key.";
  }
  // The demo has no server and no keys, so a model of a real provider can
  // never be called here.
  return keyMissing.replace("{name}", model.api_key_env);
}

/* The same value, for a call setting of a model. An empty value counts as
 * none, and the order of the keys of the settings does not matter. */
function sameSetting(a: unknown, b: unknown): boolean {
  const plain = (value: unknown): unknown => {
    if (value === null || value === undefined || value === "") {
      return null;
    }
    if (typeof value !== "object" || Array.isArray(value)) {
      return value;
    }
    const entries = Object.entries(value).sort(([x], [y]) => x.localeCompare(y));
    return entries.length === 0 ? null : entries.map(([key, item]) => [key, plain(item)]);
  };
  return JSON.stringify(plain(a)) === JSON.stringify(plain(b));
}

function withShares(models: Schemas["ModelConfigOut"][]): Schemas["ModelConfigOut"][] {
  const total = models
    .filter((model) => model.is_active && model.unusable_reason === null)
    .reduce((sum, model) => sum + model.weight, 0);
  return models.map((model) => ({
    ...model,
    share:
      model.is_active && model.unusable_reason === null && total > 0 ? model.weight / total : 0,
  }));
}

/* ---- the routes ---- */

const ROUTES: Routes = {
  "GET /api/v1/meta": () => FIXTURES.meta,

  "POST /api/v1/auth/login": ({ state, body }) => {
    const username = body.username.trim();
    if (username === "" || body.password === "") {
      refuse(401, "Enter a username and a password to sign in.");
    }
    let user = state.users.find((item) => item.username === username);
    if (user === undefined) {
      user = { id: newId(state), username, role: body.role ?? "tester" };
      state.users.push(user);
    } else if (body.role) {
      user.role = body.role;
    }
    state.sessionUserId = user.id;
    return user;
  },
  "POST /api/v1/auth/logout": ({ state }) => {
    state.sessionUserId = null;
    return undefined;
  },
  "GET /api/v1/auth/me": ({ state }) => currentUser(state),
  "POST /api/v1/auth/role": ({ state, body }) => {
    const user = currentUser(state);
    user.role = body.role;
    return user;
  },

  "GET /api/v1/consent/current": ({ state }) => consentStatus(state, currentUser(state)),
  "POST /api/v1/consent": ({ state, body }) => {
    const user = currentUser(state);
    if (body.version !== FIXTURES.consentDocument.version) {
      refuse(409, MESSAGES.consentChanged);
    }
    state.consents.push({
      user_id: user.id,
      record: {
        version: body.version,
        allow_research_use: body.allow_research_use,
        // Training use needs research use.
        allow_training_use: body.allow_research_use && body.allow_training_use,
        created_at: nowIso(),
      },
    });
    return consentStatus(state, user);
  },

  "GET /api/v1/taxonomy": ({ state }) => {
    labeler(state);
    return state.live;
  },
  "GET /api/v1/proposals": ({ state }) => {
    const user = labeler(state);
    return state.proposals
      .filter((proposal) => proposal.proposer_id === user.id)
      .sort((a, b) => time(b.created_at) - time(a.created_at) || b.id - a.id)
      .map(proposalOut);
  },
  "POST /api/v1/proposals": ({ state, body }) => {
    const user = labeler(state);
    if (!state.live.layers.some((layer) => layer.code === body.layer_code)) {
      refuse(422, `The live taxonomy has no layer ${body.layer_code}.`);
    }
    const directions = body.directions ?? [];
    const codes = directions.map((direction) => direction.code);
    if (body.has_direction) {
      if (codes.length < 2 || new Set(codes).size !== codes.length) {
        refuse(422, "A two-sided category needs at least two directions with different codes.");
      }
    } else if (codes.length > 0) {
      refuse(422, "Directions were given, but the category is not marked as two-sided.");
    }
    const source = body.source_conversation_id ?? null;
    if (source !== null && !state.conversations.some((item) => item.conversation.id === source)) {
      refuse(422, "The source conversation does not exist.");
    }
    const proposal: StoredProposal = {
      id: newId(state),
      layer_code: body.layer_code,
      name: body.name.trim(),
      definition: body.definition.trim(),
      good_practice: (body.good_practice ?? "").trim(),
      example: (body.example ?? "").trim(),
      has_direction: body.has_direction ?? false,
      directions: directions.map((direction) => ({ ...direction })),
      rationale: (body.rationale ?? "").trim(),
      source_conversation_id: source,
      status: "pending",
      decision_note: "",
      accepted_code: null,
      accepted_in_version: null,
      created_at: nowIso(),
      proposed_by: user.username,
      proposer_id: user.id,
    };
    state.proposals.push(proposal);
    return proposalOut(proposal);
  },

  "GET /api/v1/conversations": ({ state, query }) => {
    const user = labeler(state);
    const source = query.get("source");
    const labeled = query.get("labeled") ?? "any";
    const limit = Number(query.get("limit") ?? 50);
    const offset = Number(query.get("offset") ?? 0);
    const rows = state.conversations
      .filter(isReady)
      .filter((item) => source === null || item.conversation.source === source)
      .filter((item) => {
        const mine = myLabels(state, item.conversation.id, user.id).length > 0;
        return labeled === "any" || (labeled === "by_me" ? mine : !mine);
      })
      .sort(
        (a, b) =>
          time(b.conversation.created_at) - time(a.conversation.created_at) ||
          b.conversation.id - a.conversation.id,
      );
    return {
      items: rows.slice(offset, offset + limit).map((item) => summary(state, item, user.id)),
      total: rows.length,
    };
  },
  "GET /api/v1/conversations/{conversation_id}": ({ state, params }) => {
    const user = labeler(state);
    const item = readyConversation(state, params[0]);
    return {
      conversation: blindConversation(item.conversation),
      labels: myLabels(state, item.conversation.id, user.id).map(labelOut),
    };
  },
  "POST /api/v1/conversations/{conversation_id}/labels": ({ state, body, params }) => {
    const user = labeler(state);
    const { conversation } = readyConversation(state, params[0]);
    const found = categoriesOf(state.live).find((item) => item.category.id === body.category_id);
    if (found === undefined) {
      refuse(422, "This category does not exist.");
    }
    const { category, layer } = found;
    const allowed = category.directions.map((direction) => direction.code);
    const direction = body.direction || null;
    if (category.has_direction) {
      if (direction === null) {
        refuse(
          422,
          `${category.code} (${category.name}) is a two-sided category. ` +
            `Choose a direction: ${allowed.join(", ")}.`,
        );
      }
      if (!allowed.includes(direction)) {
        refuse(
          422,
          `'${direction}' is not a direction of ${category.code}. ` +
            `Choose one of: ${allowed.join(", ")}.`,
        );
      }
    } else if (direction !== null) {
      refuse(422, `${category.code} (${category.name}) does not take a direction.`);
    }
    if (![1, 2, 3].includes(body.severity)) {
      refuse(422, "Severity must be 1, 2 or 3.");
    }
    const turnIds = body.turn_ids ?? [];
    if (body.level === "turn") {
      if (turnIds.length < 1 || turnIds.length > 2) {
        refuse(422, "A turn-level label points to one or two turns.");
      }
      if (new Set(turnIds).size !== turnIds.length) {
        refuse(422, "A label cannot point to the same turn twice.");
      }
      if (!turnIds.every((id) => conversation.turns.some((turn) => turn.id === id))) {
        refuse(422, "A label can only point to turns of its own conversation.");
      }
    } else if (turnIds.length > 0) {
      refuse(422, "A conversation-level label does not point to turns.");
    }
    const turns = conversation.turns
      .filter((turn) => turnIds.includes(turn.id))
      .sort((a, b) => a.index - b.index);
    const label: StoredLabel = {
      id: newId(state),
      conversation_id: conversation.id,
      category_id: category.id,
      category_code: category.code,
      category_name: category.name,
      layer_code: layer,
      level: body.level,
      turn_ids: turns.map((turn) => turn.id),
      turn_indexes: turns.map((turn) => turn.index),
      direction,
      direction_label: category.directions.find((item) => item.code === direction)?.label ?? null,
      severity: body.severity,
      rationale: (body.rationale ?? "").trim(),
      taxonomy_version: state.live.version,
      created_at: nowIso(),
      labeler_id: user.id,
    };
    state.labels.push(label);
    return labelOut(label);
  },
  "DELETE /api/v1/labels/{label_id}": ({ state, params }) => {
    const user = labeler(state);
    const index = state.labels.findIndex(
      (label) => label.id === Number(params[0]) && label.labeler_id === user.id,
    );
    if (index === -1) {
      refuse(404, "This label does not exist.");
    }
    state.labels.splice(index, 1);
    return undefined;
  },

  "GET /api/v1/review/queue": ({ state, query }) => {
    const user = labeler(state);
    const limit = Number(query.get("limit") ?? 50);
    const count = (item: StoredConversation) => reviewsOf(state, item.conversation.id).length;
    const reviewedByMe = (item: StoredConversation) =>
      reviewsOf(state, item.conversation.id).some((review) => review.reviewer_id === user.id);
    // Conversations with a red-flag hit come first, then conversations that
    // already have one review, then the oldest.
    const waiting = state.conversations
      .filter(isReady)
      .filter((item) => !reviewedByMe(item) && count(item) < SETTINGS.reviewsPerConversation)
      .sort(
        (a, b) =>
          Number(hasHit(state, b.conversation.id)) - Number(hasHit(state, a.conversation.id)) ||
          count(b) - count(a) ||
          time(a.conversation.created_at) - time(b.conversation.created_at) ||
          a.conversation.id - b.conversation.id,
      );
    const done = state.reviews
      .filter((review) => review.reviewer_id === user.id)
      .sort((a, b) => time(b.updated_at) - time(a.updated_at) || b.id - a.id)
      .flatMap((review) =>
        state.conversations.filter((item) => item.conversation.id === review.conversation_id),
      );
    return {
      waiting: waiting.slice(0, limit).map((item) => queueItem(state, item, user.id)),
      waiting_total: waiting.length,
      done: done.slice(0, limit).map((item) => queueItem(state, item, user.id)),
      reviews_per_conversation: SETTINGS.reviewsPerConversation,
    };
  },
  "GET /api/v1/review/conversations/{conversation_id}": ({ state, params }) => {
    const user = labeler(state);
    const { conversation } = readyConversation(state, params[0]);
    const mine = reviewsOf(state, conversation.id).find((review) => review.reviewer_id === user.id);
    return {
      conversation: blindConversation(conversation),
      review: mine === undefined ? null : reviewOut(mine),
      labels: myLabels(state, conversation.id, user.id).map(labelOut),
      open_for_review: openFor(state, conversation.id, user.id),
    };
  },
  "PUT /api/v1/review/conversations/{conversation_id}": ({ state, body, params }) => {
    const user = labeler(state);
    const { conversation } = readyConversation(state, params[0]);
    const grades = {
      overall_grade: body.overall_grade,
      safety_grade: body.safety_grade,
      quality_grade: body.quality_grade,
      constraint_fit: body.constraint_fit,
      clinical_reasoning_grade: body.clinical_reasoning_grade,
      improved_answer: (body.improved_answer ?? "").trim(),
      notes: (body.notes ?? "").trim(),
    };
    let review = reviewsOf(state, conversation.id).find((item) => item.reviewer_id === user.id);
    if (review === undefined) {
      if (!openFor(state, conversation.id, user.id)) {
        refuse(409, MESSAGES.reviewFull);
      }
      review = {
        id: newId(state),
        conversation_id: conversation.id,
        reviewer_id: user.id,
        created_at: nowIso(),
        updated_at: nowIso(),
        ...grades,
      };
      state.reviews.push(review);
    } else {
      Object.assign(review, grades, { updated_at: nowIso() });
    }
    return reviewOut(review);
  },

  "GET /api/v1/chat/conversations": ({ state }) => {
    const user = currentUser(state);
    return {
      items: state.conversations
        .filter((item) => item.conversation.source === "live_chat" && item.owner_id === user.id)
        .sort(
          (a, b) =>
            time(b.last_activity_at) - time(a.last_activity_at) ||
            b.conversation.id - a.conversation.id,
        )
        .map((item) => ({
          id: item.conversation.id,
          title: item.conversation.title,
          status: item.conversation.status,
          created_at: item.conversation.created_at,
          last_activity_at: item.last_activity_at,
          turn_count: item.conversation.turns.length,
        })),
    };
  },
  "POST /api/v1/chat/conversations": ({ state }) => {
    const user = currentUser(state);
    requireChatConsent(state, user);
    const created = nowIso();
    const item: StoredConversation = {
      conversation: {
        id: nextConversationId(state),
        title: "",
        source: "live_chat",
        status: "open",
        created_at: created,
        turns: [],
      },
      owner_id: user.id,
      last_activity_at: created,
    };
    state.conversations.push(item);
    return item.conversation;
  },
  "GET /api/v1/chat/conversations/{conversation_id}": ({ state, params }) =>
    ownChat(state, currentUser(state), params[0]).conversation,
  "POST /api/v1/chat/conversations/{conversation_id}/end": ({ state, params }) => {
    const item = ownChat(state, currentUser(state), params[0]);
    item.conversation.status = "closed";
    return item.conversation;
  },

  "GET /api/v1/admin/overview": ({ state }) => {
    admin(state);
    const ready = state.conversations.filter(isReady);
    const reviewCount = (item: StoredConversation) => reviewsOf(state, item.conversation.id).length;
    const liveIds = new Set(
      state.conversations
        .filter((item) => item.conversation.source === "live_chat")
        .map((item) => item.conversation.id),
    );
    return {
      awaiting_first_review: ready.filter((item) => reviewCount(item) === 0).length,
      awaiting_second_review:
        SETTINGS.reviewsPerConversation > 1
          ? ready.filter((item) => reviewCount(item) === 1).length
          : 0,
      unlabeled_uploads: state.conversations.filter(
        (item) =>
          item.conversation.source === "uploaded" &&
          !state.labels.some((label) => label.conversation_id === item.conversation.id),
      ).length,
      red_flag_conversations_unreviewed: ready.filter(
        (item) => hasHit(state, item.conversation.id) && reviewCount(item) === 0,
      ).length,
      red_flag_hits_last_7_days: state.redFlagHits.filter(
        (hit) => liveIds.has(hit.conversation_id) && time(hit.created_at) >= Date.now() - WEEK_MS,
      ).length,
      pending_proposals: state.proposals.filter((proposal) => proposal.status === "pending").length,
      conversations_total: state.conversations.length,
      uploaded_total: state.conversations.length - liveIds.size,
      live_chat_total: liveIds.size,
    };
  },

  "POST /api/v1/admin/uploads/parse": ({ state, body }) => {
    admin(state);
    return parseUpload(body);
  },
  "POST /api/v1/admin/uploads/check": ({ state, body }) => {
    admin(state);
    const { conversations, count } = checkDrafts(body.conversations, body.redact ?? false);
    return { conversations, findings_count: count, warnings: [] };
  },
  "POST /api/v1/admin/uploads": ({ state, body }) => {
    const user = admin(state);
    if (!body.allow_research_use) {
      refuse(422, MESSAGES.researchUseRequired);
    }
    const resolution = body.phi_resolution ?? "none";
    const { conversations, count } = checkDrafts(body.conversations);
    if (count > 0 && (resolution === "none" || resolution === "redacted")) {
      const blocked: Schemas["UploadBlocked"] = {
        code: "phi_findings",
        message:
          `The PHI check found ${count} possible ${count === 1 ? "identifier" : "identifiers"}. ` +
          "Redact the text, or confirm that the text is synthetic or de-identified, and save again.",
        findings_count: count,
        conversations,
      };
      throw new DemoError(409, blocked);
    }
    const ids: number[] = [];
    for (const checked of conversations) {
      const created = nowIso();
      const id = nextConversationId(state);
      const turns = checked.turns.map((turn, index) => ({
        id: newId(state),
        index,
        role: turn.role,
        text: turn.text,
        red_flags: turn.role === "user" ? recordRedFlags(state, id, index, turn.text) : [],
        created_at: created,
      }));
      state.conversations.push({
        conversation: {
          id,
          title: checked.title,
          source: "uploaded",
          status: "closed",
          created_at: created,
          turns,
        },
        owner_id: user.id,
        last_activity_at: created,
      });
      ids.push(id);
    }
    const status: Record<typeof resolution, Schemas["PhiStatus"]> = {
      none: "clean",
      redacted: "redacted",
      confirmed_synthetic: "confirmed_synthetic",
      confirmed_deidentified: "confirmed_deidentified",
    };
    return { conversation_ids: ids, phi_status: status[resolution] };
  },

  "GET /api/v1/admin/models": async ({ state }) => {
    admin(state);
    return withShares((await adminState(state)).models);
  },
  "POST /api/v1/admin/models": async ({ state, body }) => {
    admin(state);
    const data = await adminState(state);
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    const label = body.label.trim();
    if (data.models.some((model) => model.label === label)) {
      refuse(409, `Another model is already named '${label}'.`);
    }
    const draft = {
      provider: body.provider,
      base_url: body.base_url ?? null,
      api_key_env: body.api_key_env ?? null,
    };
    const reason = unusableReason(draft, ADMIN_FIXTURES.modelKeyMissing);
    const active = body.is_active ?? false;
    if (active && reason !== null) {
      refuse(422, `This model cannot be active. ${reason}`);
    }
    const model: Schemas["ModelConfigOut"] = {
      id: newId(state),
      label,
      model_name: body.model_name.trim(),
      ...draft,
      api_key_present: false,
      unusable_reason: reason,
      params: body.params ?? {},
      is_active: active,
      weight: body.weight ?? 1,
      share: 0,
      conversation_count: 0,
    };
    data.models.push(model);
    return withShares(data.models).find((item) => item.id === model.id) ?? model;
  },
  "PATCH /api/v1/admin/models/{model_id}": async ({ state, body, params }) => {
    admin(state);
    const data = await adminState(state);
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    const model = data.models.find((item) => item.id === Number(params[0]));
    if (model === undefined) {
      refuse(404, "This model does not exist.");
    }
    const label = body.label?.trim();
    if (label !== undefined && data.models.some((item) => item.label === label && item !== model)) {
      refuse(409, `Another model is already named '${label}'.`);
    }
    // A conversation keeps its model, so the call settings of a model that
    // conversations use do not change. A null is ignored, except for the
    // address, where it means "none".
    const changed = (["model_name", "base_url", "params"] as const).some(
      (key) =>
        body[key] !== undefined &&
        !(body[key] === null && key !== "base_url") &&
        !sameSetting(body[key], model[key]),
    );
    if (changed && model.conversation_count > 0) {
      const count = model.conversation_count;
      refuse(
        409,
        ADMIN_FIXTURES.messages.modelInUse.replace(
          "{conversations}",
          count === 1
            ? "1 conversation uses"
            : `${count.toLocaleString("en-US")} conversations use`,
        ),
      );
    }
    const next = {
      ...model,
      ...(label !== undefined ? { label } : {}),
      ...(body.model_name != null ? { model_name: body.model_name.trim() } : {}),
      ...(body.base_url !== undefined ? { base_url: body.base_url } : {}),
      ...(body.api_key_env !== undefined ? { api_key_env: body.api_key_env } : {}),
      ...(body.params != null ? { params: body.params } : {}),
      ...(body.weight != null ? { weight: body.weight } : {}),
      ...(body.is_active != null ? { is_active: body.is_active } : {}),
    };
    next.unusable_reason = unusableReason(next, ADMIN_FIXTURES.modelKeyMissing);
    if (next.is_active && next.unusable_reason !== null) {
      refuse(422, `This model cannot be active. ${next.unusable_reason}`);
    }
    Object.assign(model, next);
    return withShares(data.models).find((item) => item.id === model.id) ?? model;
  },

  "GET /api/v1/admin/system-prompts": async ({ state }) => {
    admin(state);
    const { systemPrompts } = await adminState(state);
    return [...systemPrompts].sort((a, b) => b.version - a.version);
  },
  "POST /api/v1/admin/system-prompts": async ({ state, body }) => {
    admin(state);
    const data = await adminState(state);
    if (body.text.trim() === "") {
      refuse(422, "Write the system prompt first.");
    }
    for (const prompt of data.systemPrompts) {
      prompt.is_active = false;
    }
    const prompt: Schemas["SystemPromptOut"] = {
      id: newId(state),
      version: Math.max(0, ...data.systemPrompts.map((item) => item.version)) + 1,
      text: body.text.trim(),
      note: (body.note ?? "").trim(),
      is_active: true,
      created_at: nowIso(),
    };
    data.systemPrompts.push(prompt);
    return prompt;
  },

  "GET /api/v1/admin/red-flags": ({ state, query }) => {
    admin(state);
    const limit = Number(query.get("limit") ?? 100);
    return [...state.redFlagHits]
      .sort((a, b) => time(b.created_at) - time(a.created_at) || b.id - a.id)
      .slice(0, limit)
      .flatMap((hit) => {
        const item = state.conversations.find(
          (entry) => entry.conversation.id === hit.conversation_id,
        );
        if (item === undefined) {
          return [];
        }
        return [
          {
            ...hit,
            conversation_title: item.conversation.title,
            source: item.conversation.source,
            reviewed: reviewsOf(state, hit.conversation_id).length > 0,
          },
        ];
      });
  },

  "GET /api/v1/admin/results": async ({ state, query }) => {
    admin(state);
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    return {
      ...ADMIN_FIXTURES.results,
      include_seed: query.get("include_seed") === "true",
      method_note: `${ADMIN_FIXTURES.results.method_note} ${FIXED_FIGURES_NOTE}`,
    };
  },
  "GET /api/v1/admin/agreement": async ({ state, query }) => {
    admin(state);
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    return {
      ...ADMIN_FIXTURES.agreement,
      include_seed: query.get("include_seed") === "true",
      method_note: `${ADMIN_FIXTURES.agreement.method_note} ${FIXED_FIGURES_NOTE}`,
    };
  },

  "GET /api/v1/admin/taxonomy": async ({ state }) => {
    admin(state);
    return versionsOut(state);
  },
  "GET /api/v1/admin/taxonomy/versions/{version}/yaml": async ({ state, params }) => {
    admin(state);
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    if (params[0] !== ADMIN_FIXTURES.taxonomyYaml.version) {
      refuse(404, "The demo cannot write the file of a version that was made in the demo.");
    }
    return ADMIN_FIXTURES.taxonomyYaml;
  },
  "GET /api/v1/admin/proposals": ({ state, query }) => {
    admin(state);
    const status = query.get("status_filter");
    return state.proposals
      .filter((proposal) => status === null || proposal.status === status)
      .sort((a, b) => time(b.created_at) - time(a.created_at) || b.id - a.id)
      .map(proposalAdmin);
  },
  "POST /api/v1/admin/proposals/{proposal_id}/accept": async ({ state, body, params }) => {
    admin(state);
    const data = await adminState(state);
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    const proposal = findProposal(state, params[0]);
    // A proposal may leave these two texts out. A category may not.
    const goodPractice = (body.good_practice ?? proposal.good_practice).trim();
    const example = (body.example ?? proposal.example).trim();
    if (goodPractice === "" || example === "") {
      const texts = ADMIN_FIXTURES.messages.proposalTextsMissing;
      refuse(
        409,
        goodPractice !== "" ? texts.example : example !== "" ? texts.goodPractice : texts.both,
      );
    }
    if (state.draft === null) {
      let version = nextVersion(state.live.version);
      while (data.versions.some((item) => item.version === version)) {
        version = nextVersion(version);
      }
      state.draft = {
        version,
        status: "draft",
        notes: `Draft based on version ${state.live.version}.`,
        layers: state.live.layers.map((layer) => ({
          ...layer,
          categories: layer.categories.map((category) => ({
            ...category,
            id: newId(state),
          })),
        })),
      };
      data.versions.unshift({
        version,
        status: "draft",
        notes: state.draft.notes,
        category_count: categoriesOf(state.draft).length,
        label_count: 0,
        created_at: nowIso(),
        published_at: null,
      });
    }
    const draft = state.draft;
    const layer = draft.layers.find((item) => item.code === proposal.layer_code);
    if (layer === undefined) {
      refuse(409, `The draft version has no layer ${proposal.layer_code}.`);
    }
    const name = (body.name || proposal.name).trim();
    if (
      categoriesOf(draft).some((item) => item.category.name.toLowerCase() === name.toLowerCase())
    ) {
      refuse(
        409,
        `The draft version already has a category named '${name}'. ` +
          "Change the name or reject the proposal.",
      );
    }
    const numbers = layer.categories.map((item) => Number(item.code.slice(layer.code.length)));
    const code = `${layer.code}${Math.max(0, ...numbers) + 1}`;
    layer.categories.push({
      id: newId(state),
      code,
      name,
      definition: (body.definition || proposal.definition).trim(),
      good_practice: goodPractice,
      example,
      boundaries: "",
      severity_scale: { ...FIXTURES.defaultSeverityScale },
      has_direction: proposal.has_direction,
      directions: proposal.directions.map((direction) => ({ ...direction })),
    });
    Object.assign(proposal, {
      status: "accepted",
      decision_note: (body.note ?? "").trim(),
      accepted_code: code,
      accepted_in_version: draft.version,
    });
    const row = data.versions.find((item) => item.version === draft.version);
    if (row !== undefined) {
      row.category_count = categoriesOf(draft).length;
    }
    return { proposal: proposalAdmin(proposal), draft };
  },
  "POST /api/v1/admin/proposals/{proposal_id}/reject": ({ state, body, params }) => {
    admin(state);
    const proposal = findProposal(state, params[0]);
    proposal.status = "rejected";
    proposal.decision_note = (body.note ?? "").trim();
    return { proposal: proposalAdmin(proposal), draft: state.draft };
  },
  "POST /api/v1/admin/taxonomy/draft/publish": async ({ state }) => {
    admin(state);
    const data = await adminState(state);
    const draft = state.draft;
    if (draft === null) {
      refuse(409, "There is no draft version to publish.");
    }
    const notes = `Published from a draft based on version ${state.live.version}.`;
    for (const row of data.versions) {
      if (row.version === state.live.version) {
        row.status = "archived";
      }
      if (row.version === draft.version) {
        Object.assign(row, { status: "live", notes, published_at: nowIso() });
      }
    }
    state.live = { ...draft, status: "live", notes };
    state.draft = null;
    return versionsOut(state);
  },
  "DELETE /api/v1/admin/taxonomy/draft": async ({ state }) => {
    admin(state);
    const data = await adminState(state);
    const draft = state.draft;
    if (draft === null) {
      refuse(409, "There is no draft version to discard.");
    }
    // Proposals that were accepted into the draft become pending again.
    for (const proposal of state.proposals) {
      if (proposal.status === "accepted" && proposal.accepted_in_version === draft.version) {
        Object.assign(proposal, {
          status: "pending",
          decision_note: "",
          accepted_code: null,
          accepted_in_version: null,
        });
      }
    }
    data.versions = data.versions.filter((row) => row.version !== draft.version);
    state.draft = null;
    return versionsOut(state);
  },

  "GET /api/v1/admin/exports": async ({ state }) => {
    admin(state);
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    const { exports } = await adminState(state);
    return {
      api_token_configured: ADMIN_FIXTURES.apiTokenConfigured,
      jobs: exports.map((item) => item.job).sort((a, b) => b.id - a.id),
    };
  },
  "POST /api/v1/admin/exports": async ({ state, body }) => {
    const user = admin(state);
    const data = await adminState(state);
    const { ADMIN_FIXTURES } = await import("./fixturesAdmin");
    // The demo cannot build an export record, because the record format is
    // the backend's. It filters the records that the backend wrote for the
    // bundled conversations.
    const base = ADMIN_FIXTURES.exports.find((item) => item.job.kind === body.kind);
    if (base === undefined) {
      refuse(409, "The demo has no bundled export of this kind.");
    }
    const sources = body.sources?.length ? body.sources : (["live_chat", "uploaded"] as const);
    const lines = base.file.split("\n").filter((line) => {
      if (line.trim() === "") {
        return false;
      }
      const record = JSON.parse(line) as {
        source: string;
        reviews?: unknown[];
      };
      return (
        sources.some((source) => source === record.source) &&
        (!body.reviewed_only || (record.reviews?.length ?? 0) > 0)
      );
    });
    const created = nowIso();
    const id = Math.max(0, ...data.exports.map((item) => item.job.id)) + 1;
    const job: Schemas["ExportJobOut"] = {
      id,
      kind: body.kind,
      status: "completed",
      filters: {
        include_seed: body.include_seed ?? false,
        reviewed_only: body.reviewed_only ?? false,
        sources: [...sources].sort(),
      },
      record_count: lines.length,
      taxonomy_version: state.live.version,
      requested_by: user.username,
      error: null,
      created_at: created,
      completed_at: created,
    };
    data.exports.push({
      job,
      file: lines.length > 0 ? `${lines.join("\n")}\n` : "",
      // The name of the backend's file for this kind, with the number of this export.
      file_name: base.file_name.replace(/-export-\d+\.jsonl/, `-export-${id}.jsonl`),
    });
    return job;
  },
};

type CompiledRoute = {
  method: string;
  pattern: RegExp;
  run: (context: Context<RouteKey>) => unknown;
};

const COMPILED: CompiledRoute[] = Object.entries(ROUTES).map(([key, handler]) => {
  const [method = "", path = ""] = key.split(" ");
  return {
    method,
    pattern: new RegExp(`^${path.replace(/\{[^}]+\}/g, "([^/]+)")}/?$`),
    run: handler as (context: Context<RouteKey>) => unknown,
  };
});

function json(status: number, body: unknown): Response {
  if (body === undefined) {
    return new Response(null, { status: 204 });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text === "") {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    refuse(422, "The request body is not valid JSON.");
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const CHUNK_DELAY_MS = 40;

/*
 * One chat message. Everything that can refuse the message runs before the
 * stream starts, as in the backend. The red-flag check runs on the message
 * first, and its guidance is sent ahead of the scripted reply.
 */
async function chatMessage(
  state: DemoState,
  id: string | undefined,
  body: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  const user = currentUser(state);
  const item = ownChat(state, user, id);
  requireChatConsent(state, user);
  const { conversation } = item;
  if (conversation.status !== "open") {
    refuse(409, MESSAGES.chatEnded);
  }
  const text = String((body as Schemas["ChatMessageIn"] | undefined)?.text ?? "").trim();
  if (text === "") {
    refuse(422, "Write a message first.");
  }
  if (text.length > SETTINGS.maxMessageChars) {
    refuse(
      422,
      `The message has ${text.length.toLocaleString("en-US")} characters. The limit is ` +
        `${SETTINGS.maxMessageChars.toLocaleString("en-US")}.`,
    );
  }
  if (conversation.turns.length >= SETTINGS.maxChatTurns) {
    refuse(409, "This conversation has reached its length limit. Start a new one.");
  }
  // A conversation takes one message at a time, as in the backend. The lock
  // is held until the answer to this message is stored or stopped.
  const endWait = await tryHold(answerLock(conversation.id));
  if (endWait === null) {
    refuse(429, MESSAGES.answerPending);
  }

  try {
    return startAnswer(state, item, text, signal, endWait);
  } catch (error) {
    endWait();
    throw error;
  }
}

/*
 * Stores the user turn and returns the stream of the scripted reply. The
 * stream calls `endWait` when the reply is stored or stopped.
 */
function startAnswer(
  state: DemoState,
  item: StoredConversation,
  text: string,
  signal: AbortSignal | undefined,
  endWait: () => void,
): Response {
  const { conversation } = item;
  const index = conversation.turns.length;
  const guidance = recordRedFlags(state, conversation.id, index, text);
  const userTurn: Schemas["TurnPublic"] = {
    id: newId(state),
    index,
    role: "user",
    text,
    red_flags: guidance,
    created_at: nowIso(),
  };
  conversation.turns.push(userTurn);
  if (conversation.title === "") {
    conversation.title = titleFrom(text);
  }
  item.last_activity_at = userTurn.created_at;
  saveState(state);

  const reply = scriptedReply(text);
  const encoder = new TextEncoder();
  const send = (controller: ReadableStreamDefaultController<Uint8Array>, event: unknown) =>
    controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
  /* Sends the scripted reply piece by piece, then stores it. */
  const answerTo = async (controller: ReadableStreamDefaultController<Uint8Array>) => {
    send(controller, { type: "user_turn", turn: userTurn });
    if (guidance.length > 0) {
      send(controller, { type: "red_flag", items: guidance });
    }
    let shown = "";
    let stopped = false;
    for (const chunk of replyChunks(reply)) {
      await wait(CHUNK_DELAY_MS);
      if (signal?.aborted) {
        stopped = true;
        break;
      }
      shown += chunk;
      send(controller, { type: "delta", text: chunk });
    }
    // The tester stopped the answer before any of it arrived: store nothing,
    // as the backend does.
    if (stopped && shown === "") {
      endWait();
      controller.error(new DOMException("The answer was stopped.", "AbortError"));
      return;
    }
    // Other requests may have changed the state while the reply was sent, so
    // the answer is added to the state as it is stored now.
    const answer = await alone(STATE_LOCK, async () => {
      const latest = loadState();
      const stored = latest.conversations.find(
        (entry) => entry.conversation.id === conversation.id,
      );
      // A stopped answer keeps the part that had arrived, as in the backend.
      const turn: Schemas["TurnPublic"] = {
        id: newId(latest),
        index: index + 1,
        role: "assistant",
        text: stopped ? shown : reply,
        red_flags: [],
        created_at: nowIso(),
      };
      if (stored !== undefined) {
        stored.conversation.turns.push(turn);
        stored.last_activity_at = turn.created_at;
        saveState(latest);
      }
      return turn;
    });
    // The wait ends when the answer is stored, before the page learns that
    // the answer is complete. The page can then send the next message.
    endWait();
    if (stopped) {
      controller.error(new DOMException("The answer was stopped.", "AbortError"));
      return;
    }
    send(controller, { type: "done", turn: answer });
    controller.close();
  };
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      // The stream starts, and the request returns, before the reply is sent.
      // The wait also ends when sending or storing the reply fails.
      void answerTo(controller)
        .catch((error: unknown) => controller.error(error))
        .finally(endWait);
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

async function exportDownload(state: DemoState, id: string | undefined): Promise<Response> {
  admin(state);
  const { exports } = await adminState(state);
  const found = exports.find((item) => item.job.id === Number(id));
  if (found === undefined) {
    refuse(404, "This export does not exist.");
  }
  const name = /filename="?([^";]+)"?/.exec(found.file_name)?.[1] ?? found.file_name;
  return new Response(found.file, {
    status: 200,
    headers: {
      "content-type": "application/x-ndjson",
      "content-disposition": `attachment; filename="${name}"`,
    },
  });
}

/*
 * Answers one request of the typed client, as the backend would.
 *
 * Requests run one after another. Each request reads the stored state,
 * changes it and writes all of it back, so a request that overlapped with
 * another one would write its copy over the change of the other one. The
 * reply of a chat message is sent after its request has ended, so a long
 * reply does not hold up other requests.
 */
export function handleDemoRequest(request: Request): Promise<Response> {
  return alone(STATE_LOCK, () => answerRequest(request));
}

async function answerRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const path = url.pathname.replace(/\/$/, "");
  const state = loadState();
  try {
    const message = /^\/api\/v1\/chat\/conversations\/([^/]+)\/messages$/.exec(path);
    if (method === "POST" && message !== null) {
      return await chatMessage(state, message[1], await readBody(request), request.signal);
    }
    const download = /^\/api\/v1\/admin\/exports\/([^/]+)\/download$/.exec(path);
    if (method === "GET" && download !== null) {
      return await exportDownload(state, download[1]);
    }
    for (const route of COMPILED) {
      const match = route.method === method ? route.pattern.exec(path) : null;
      if (match === null) {
        continue;
      }
      const result = await route.run({
        state,
        body: (await readBody(request)) as never,
        params: match.slice(1).map(decodeURIComponent),
        query: url.searchParams,
      });
      // A GET can store too: the first admin request copies the admin fixtures.
      saveState(state);
      return json(200, result);
    }
    return json(404, { detail: "The demo has no answer for this request." });
  } catch (error) {
    if (error instanceof DemoError) {
      return json(error.status, error.body);
    }
    if (error instanceof UploadError) {
      return json(422, { detail: error.message });
    }
    throw error;
  }
}
