/*
 * Types of the demo fixtures and of the state that the mock backend keeps.
 * They build on the types generated from the backend's openapi.json, so the
 * type check fails when a fixture or an answer of the mock backend does not
 * match the contract.
 */
import type { Schemas } from "@/api/client";

export type FixtureLabel = Schemas["LabelOut"] & { labeler: string };
export type FixtureReview = Schemas["ReviewOut"] & { reviewer: string };

export type FixtureConversation = {
  conversation: Schemas["ConversationPublic"];
  owner: string;
  last_activity_at: string;
  labels: FixtureLabel[];
  reviews: FixtureReview[];
};

/* One rule of the backend's red-flag check: what to show and its patterns. */
export type RedFlagRule = {
  guidance: Schemas["EmergencyGuidance"];
  patterns: string[];
};

export type DemoMessages = {
  directionRequired: string;
  directionNotAllowed: string;
  consentRequired: string;
  chatEnded: string;
  consentChanged: string;
  uploadBlocked: string;
  uploadBlockedCode: string;
  researchUseRequired: string;
  reviewFull: string;
  answerPending: string;
};

/* Messages of the backend that only an admin can receive. */
export type DemoAdminMessages = {
  /* "{conversations}" stands for "1 conversation uses" or "N conversations use". */
  modelInUse: string;
  /* A proposal that lacks one of the two texts of a category, or both. */
  proposalTextsMissing: { goodPractice: string; example: string; both: string };
};

export type DemoFixtures = {
  capturedAt: string;
  meta: Schemas["MetaOut"];
  consentDocument: Schemas["ConsentDocument"];
  users: Schemas["UserOut"][];
  consents: { username: string; record: Schemas["ConsentRecord"] | null }[];
  taxonomy: Schemas["TaxonomyOut"];
  conversations: FixtureConversation[];
  proposals: Schemas["ProposalAdmin"][];
  redFlagHits: Schemas["RedFlagHitOut"][];
  redFlagRules: RedFlagRule[];
  redFlagSamples: { text: string; rule_ids: string[] }[];
  messages: DemoMessages;
  settings: {
    reviewsPerConversation: number;
    chatIdleCloseMinutes: number;
    maxMessageChars: number;
    maxChatTurns: number;
  };
  phi: { markers: Record<string, string>; labels: Record<string, string> };
  defaultSeverityScale: Record<string, string>;
};

export type FixtureExport = {
  job: Schemas["ExportJobOut"];
  file: string;
  file_name: string;
};

/* Data that only the admin pages read. It sits in its own file, so that the
 * pages for testers and clinicians do not load it. */
export type DemoAdminFixtures = {
  taxonomyVersions: Schemas["TaxonomyVersionSummary"][];
  taxonomyYaml: Schemas["TaxonomyYamlOut"];
  models: Schemas["ModelConfigOut"][];
  modelKeyMissing: string;
  messages: DemoAdminMessages;
  systemPrompts: Schemas["SystemPromptOut"][];
  results: Schemas["ResultsOut"];
  agreement: Schemas["AgreementOut"];
  overview: Schemas["OverviewOut"];
  exports: FixtureExport[];
  apiTokenConfigured: boolean;
};

export type StoredConversation = {
  conversation: Schemas["ConversationPublic"];
  owner_id: number;
  last_activity_at: string;
};
export type StoredLabel = Schemas["LabelOut"] & { labeler_id: number };
export type StoredReview = Schemas["ReviewOut"] & { reviewer_id: number };
export type StoredProposal = Schemas["ProposalAdmin"] & { proposer_id: number };
export type StoredHit = {
  id: number;
  conversation_id: number;
  turn_index: number;
  rule_id: string;
  label: string;
  matched_text: string;
  created_at: string;
};

export type AdminState = {
  versions: Schemas["TaxonomyVersionSummary"][];
  models: Schemas["ModelConfigOut"][];
  systemPrompts: Schemas["SystemPromptOut"][];
  exports: FixtureExport[];
};

/* Everything that the demo keeps in localStorage. */
export type DemoState = {
  fixtureVersion: string;
  dateShiftMs: number;
  nextId: number;
  sessionUserId: number | null;
  users: Schemas["UserOut"][];
  consents: { user_id: number; record: Schemas["ConsentRecord"] }[];
  conversations: StoredConversation[];
  labels: StoredLabel[];
  reviews: StoredReview[];
  proposals: StoredProposal[];
  redFlagHits: StoredHit[];
  live: Schemas["TaxonomyOut"];
  draft: Schemas["TaxonomyOut"] | null;
  admin: AdminState | null;
};
