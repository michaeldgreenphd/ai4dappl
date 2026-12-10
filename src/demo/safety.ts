/*
 * The red-flag check of the demo.
 *
 * The rules are the backend's own: the capture script stores each rule's
 * patterns and its emergency guidance in the fixtures, and this file runs the
 * patterns in the browser. tests/demo.test.ts compares the result with the
 * backend's answers for a set of synthetic sentences.
 *
 * Limits: the check matches phrases. It will miss some emergencies and flag
 * some harmless messages. JavaScript reads `\w` as unaccented letters only, so
 * a word with an accented letter can match differently than in the backend.
 */
import { FIXTURES } from "./fixtures";
import type { RedFlagRule } from "./types";

const MAX_MATCHED_TEXT = 200;

let compiled: { rule: RedFlagRule; patterns: RegExp[] }[] | null = null;

function rules(): { rule: RedFlagRule; patterns: RegExp[] }[] {
  compiled ??= FIXTURES.redFlagRules.map((rule) => ({
    rule,
    patterns: rule.patterns.map((pattern) => new RegExp(pattern, "i")),
  }));
  return compiled;
}

/* One match per rule that fires on this text, as in the backend. */
export function checkRedFlags(text: string): { rule: RedFlagRule; matched: string }[] {
  // Curly apostrophes would stop "can't" from matching.
  const normalized = text.replace(/[‘’]/g, "'");
  const matches: { rule: RedFlagRule; matched: string }[] = [];
  for (const { rule, patterns } of rules()) {
    for (const pattern of patterns) {
      const found = pattern.exec(normalized);
      if (found !== null) {
        matches.push({ rule, matched: found[0].slice(0, MAX_MATCHED_TEXT) });
        break;
      }
    }
  }
  return matches;
}

/* The contact values that the emergency guidance shows. The PHI stand-in does
 * not treat them as personal. */
export function publicContacts(): string[] {
  const contacts = new Set<string>();
  for (const rule of FIXTURES.redFlagRules) {
    for (const resource of rule.guidance.resources ?? []) {
      contacts.add(resource.contact);
    }
  }
  return [...contacts];
}
