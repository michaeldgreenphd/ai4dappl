/*
 * Stand-ins for the backend's transcript parser and PHI check.
 *
 * The backend owns both rules (app/uploads/ in ai4dappl-backend). The demo
 * build has no backend, so this file answers the upload page with a much
 * smaller version: it reads pasted text and JSON, and it looks for email
 * addresses, phone numbers and Social Security numbers only. Every preview
 * carries a warning that says so. Do not use this file outside the demo.
 */
import type { Schemas } from "@/api/client";

import { FIXTURES } from "./fixtures";
import { publicContacts } from "./safety";

type Draft = Schemas["ConversationDraft"];
type Checked = Schemas["ConversationChecked"];
type Finding = Schemas["PhiFinding"];
type Role = Schemas["TurnRole"];

export const STAND_IN_WARNING =
  "Demo: a simplified parser and a simplified PHI check made this preview. The demo check " +
  "looks for email addresses, phone numbers and Social Security numbers only.";

export class UploadError extends Error {}

const USER_LABELS = [
  "user",
  "patient",
  "human",
  "me",
  "you",
  "q",
  "question",
  "customer",
  "client",
];
const ASSISTANT_LABELS = [
  "assistant",
  "ai",
  "bot",
  "chatbot",
  "model",
  "a",
  "answer",
  "response",
  "agent",
];
const TURN_LIST_KEYS = ["messages", "turns", "conversation", "transcript", "dialogue", "chat"];
const ROLE_KEYS = ["role", "speaker", "author", "from", "sender"];
const TEXT_KEYS = ["content", "text", "message", "value", "body"];
const DEFAULT_TITLE_LENGTH = 70;

/* The three kinds that the stand-in looks for. The patterns for these kinds
 * are the backend's first pattern of each kind. */
const PHI_PATTERNS: [string, RegExp][] = [
  ["ssn", /(?<![\d-])\d{3}-\d{2}-\d{4}(?![\d-])/g],
  ["email", /\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b/g],
  [
    "phone",
    /(?<![\w.\-/])(?:\+?1[\s.\-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.\-])\d{3}[\s.\-]\d{4}(?![\w\-])/g,
  ],
];

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

export function findPhi(text: string): Finding[] {
  const allowed = new Set(publicContacts().map(digits));
  const findings: Finding[] = [];
  for (const [kind, pattern] of PHI_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index;
      const end = start + match[0].length;
      const overlaps = findings.some((other) => start < other.end && other.start < end);
      if (overlaps || (kind === "phone" && allowed.has(digits(match[0])))) {
        continue;
      }
      findings.push({ kind, label: FIXTURES.phi.labels[kind] ?? kind, text: match[0], start, end });
    }
  }
  return findings.sort((a, b) => a.start - b.start);
}

export function redact(text: string): string {
  let result = text;
  for (const finding of findPhi(text).reverse()) {
    const marker = FIXTURES.phi.markers[finding.kind] ?? "[REDACTED]";
    result = `${result.slice(0, finding.start)}${marker}${result.slice(finding.end)}`;
  }
  return result;
}

function titleFrom(text: string): string {
  const flat = text.split(/\s+/).filter(Boolean).join(" ");
  if (flat.length <= DEFAULT_TITLE_LENGTH) {
    return flat;
  }
  const cut = flat.slice(0, DEFAULT_TITLE_LENGTH);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 1))}...`;
}

export { titleFrom };

/* Runs the stand-in PHI check on drafts. Returns the preview and the number
 * of findings. */
export function checkDrafts(
  drafts: Draft[],
  redactFirst = false,
): { conversations: Checked[]; count: number } {
  let count = 0;
  const conversations = drafts.map((draft) => {
    const turns = draft.turns.map((turn) => {
      const text = redactFirst ? redact(turn.text) : turn.text;
      const findings = findPhi(text);
      count += findings.length;
      return { role: turn.role, text, findings };
    });
    const rawTitle = draft.title?.trim() || titleFrom(turns[0]?.text ?? "");
    const title = redactFirst ? redact(rawTitle) : rawTitle;
    const titleFindings = findPhi(title);
    count += titleFindings.length;
    return {
      title,
      source_model_label: draft.source_model_label ?? null,
      title_findings: titleFindings,
      turns,
    };
  });
  return { conversations, count };
}

function roleOf(label: string): Role | null {
  const lower = label.trim().toLowerCase();
  if (USER_LABELS.includes(lower)) {
    return "user";
  }
  if (ASSISTANT_LABELS.includes(lower)) {
    return "assistant";
  }
  return null;
}

function parseText(content: string): { drafts: Draft[]; warnings: string[] } {
  const drafts: Draft[] = [];
  const warnings: string[] = [];
  let current: Draft = { title: "", turns: [] };
  let skipped = false;
  const close = () => {
    if (current.turns.length > 0) {
      drafts.push(current);
    }
    current = { title: "", turns: [] };
  };
  for (const line of content.replace(/\r\n/g, "\n").split("\n")) {
    if (/^\s*(?:-{3,}|={3,}|\*{3,}|#{3,})\s*$/.test(line)) {
      close();
      continue;
    }
    const labeled = /^\s*([A-Za-z][A-Za-z ]{0,20}?)\s*:\s*(.*)$/.exec(line);
    const label = labeled?.[1]?.trim().toLowerCase();
    const rest = labeled?.[2] ?? "";
    if (label === "title" && current.turns.length === 0) {
      current.title = rest.trim();
      continue;
    }
    if (label === "source model" && current.turns.length === 0) {
      current.source_model_label = rest.trim() || null;
      continue;
    }
    const role = label === undefined ? null : roleOf(label);
    if (role !== null) {
      current.turns.push({ role, text: rest.trim() });
      continue;
    }
    const last = current.turns[current.turns.length - 1];
    if (last !== undefined) {
      last.text = `${last.text}\n${line}`.trim();
    } else if (line.trim() !== "") {
      skipped = true;
    }
  }
  close();
  if (skipped) {
    warnings.push("Lines before the first speaker label were left out.");
  }
  return { drafts, warnings };
}

function firstString(item: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = item[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function draftFromJson(value: unknown): Draft {
  let list: unknown;
  let title = "";
  let model: string | null = null;
  if (Array.isArray(value)) {
    list = value;
  } else if (isRecord(value)) {
    list = TURN_LIST_KEYS.map((key) => value[key]).find((item) => Array.isArray(item));
    title = typeof value.title === "string" ? value.title : "";
    model = typeof value.model === "string" ? value.model : null;
  }
  if (!Array.isArray(list)) {
    throw new UploadError(
      `Each conversation needs a list of messages under one of these keys: ${TURN_LIST_KEYS.join(", ")}.`,
    );
  }
  const turns: Draft["turns"] = [];
  for (const message of list) {
    if (!isRecord(message)) {
      throw new UploadError("Each message in the JSON must be an object with a role and a text.");
    }
    const speaker = firstString(message, ROLE_KEYS);
    const text = firstString(message, TEXT_KEYS);
    if (speaker === null || text === null) {
      throw new UploadError("Each message in the JSON must be an object with a role and a text.");
    }
    const role = roleOf(speaker);
    if (role === null) {
      throw new UploadError(
        `The role '${speaker}' is not known. Use user or assistant (patient, human, ai and bot also work).`,
      );
    }
    turns.push({ role, text: text.trim() });
  }
  return { title, source_model_label: model, turns };
}

function parseJson(content: string): { drafts: Draft[]; warnings: string[] } {
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch {
    throw new UploadError("The upload is not valid JSON.");
  }
  let items: unknown[];
  if (isRecord(value) && Array.isArray(value.conversations)) {
    items = value.conversations;
  } else if (
    Array.isArray(value) &&
    value.every((item) => isRecord(item) && firstString(item, ROLE_KEYS) !== null)
  ) {
    items = [value]; // a bare list of messages is one conversation
  } else if (Array.isArray(value)) {
    items = value;
  } else {
    items = [value];
  }
  return { drafts: items.map(draftFromJson), warnings: [] };
}

/* Reads a transcript. The answer has the same shape as the backend's. */
export function parseUpload(body: Schemas["ParseIn"]): Schemas["ParseOut"] {
  if (body.content.trim() === "") {
    throw new UploadError("The upload is empty.");
  }
  if (body.format === "csv") {
    throw new UploadError(
      "The demo reads pasted text and JSON only. The full application also reads CSV files.",
    );
  }
  const { drafts, warnings } =
    body.format === "json" ? parseJson(body.content) : parseText(body.content);
  const usable = drafts.filter((draft) => draft.turns.length > 0);
  if (usable.length === 0) {
    throw new UploadError(
      "No conversation was found in the upload. Check the format and the speaker labels.",
    );
  }
  const { conversations, count } = checkDrafts(usable);
  return { conversations, findings_count: count, warnings: [STAND_IN_WARNING, ...warnings] };
}
