/*
 * Only the demo backend calls this module. It returns a copy for blind
 * reading, so a tester can still read the original conversation. The
 * backend's list is finite and cannot hide every clue to the source.
 */
import type { Schemas } from "@/api/client";
import { ASSISTANT_NAME, PRODUCT_NAME } from "@/lib/brand";

import { pattern, replacement } from "./identityRules.json";

// Python includes Unicode letters and numbers in a word boundary.
const modelNames = new RegExp(
  pattern.replaceAll(String.raw`[\w-`, String.raw`[\p{L}\p{N}_-`),
  "giu",
);
function literal(word: string): string {
  return word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function namePattern(names: string, flags: string): RegExp {
  return new RegExp(String.raw`(?<![\p{L}\p{N}_-])(?:${names})(?![\p{L}\p{N}_-])`, flags);
}
const words = PRODUCT_NAME.split(" ").map(literal);
const names = namePattern([literal(ASSISTANT_NAME), words.join("\\s+")].join("|"), "giu");
// The abbreviated product name matches only in title case. Keep ordinary prose.
const shortName = namePattern(words.slice(0, -1).join("\\s+"), "gu");

export function blindText(text: string): string {
  return text
    .replace(modelNames, (match, maker?: string) => {
      // The first capture group names a company. Keep the words "made by".
      return maker ? match.slice(0, -maker.length) + replacement : replacement;
    })
    .replace(names, replacement)
    .replace(shortName, replacement);
}

export function blindConversation(
  conversation: Schemas["ConversationPublic"],
): Schemas["ConversationPublic"] {
  return {
    ...conversation,
    title: blindText(conversation.title),
    turns: conversation.turns.map((turn) => ({ ...turn, text: blindText(turn.text) })),
  };
}
