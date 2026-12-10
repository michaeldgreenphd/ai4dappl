#!/usr/bin/env node
/*
 * Scans the repo for API keys and for obvious PHI patterns. Runs in
 * pre-commit and in CI. It uses only Node's standard library.
 *
 * Usage: node scripts/check-secrets-phi.mjs [paths...]
 * With no paths it scans every file that git tracks or would track.
 *
 * A line that must contain a matching value can carry the marker
 * `scan: allow`. Keep such lines to a minimum. The backend repo has the same
 * scan in scripts/check_secrets_phi.py.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const SECRET_PATTERNS = {
  "Anthropic API key": /sk-ant-[A-Za-z0-9_-]{20,}/g,
  "OpenAI API key": /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/g,
  "Google API key": /\bAIza[0-9A-Za-z_-]{35}\b/g,
  "AWS access key": /\bAKIA[0-9A-Z]{16}\b/g,
  "GitHub token": /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g,
  "Slack token": /\bxox[baprs]-[A-Za-z0-9-]{10,}/g,
  "Private key": /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/g,
  "Hard-coded credential":
    /\b(?:api[_-]?key|secret|token|passwd|password)\b\s*[:=]\s*["'][A-Za-z0-9_\-+/=]{24,}["']/gi,
};

const PHI_PATTERNS = {
  "Social Security number": /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g,
  "Record number": /\b(?:MRN|medical record (?:number|no\.?))\s*[:#]?\s*\d{5,}/gi,
  "Date of birth":
    /\b(?:DOB|date of birth|born on)\s*[:-]?\s*\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}/gi,
  "Phone number": /(?<![\d-])\(?\b[2-9]\d{2}\)?[\s.-]\d{3}[\s.-]\d{4}\b(?![\d-])/g,
  "Email address": /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
};

// Values that look like PHI but are public or reserved for examples.
const ALLOWED_VALUES = [
  /\b555[\s.-]01\d{2}\b/,
  /1?-?800-222-1222/,
  /@(?:[A-Za-z0-9-]+\.)*example\.(?:com|org|net)\b/,
  /noreply@anthropic\.com/,
  /@users\.noreply\.github\.com/,
];

const SKIP_SUFFIXES = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".woff", ".woff2", ".pdf", ".lock",
]);
const SKIP_NAMES = new Set(["package-lock.json"]);
const ALLOW_MARKER = "scan: allow";

function isAllowed(value) {
  return ALLOWED_VALUES.some((pattern) => pattern.test(value));
}

export function scanText(text) {
  const findings = [];
  text.split("\n").forEach((line, index) => {
    if (line.includes(ALLOW_MARKER)) {
      return;
    }
    for (const [kind, pattern] of Object.entries(SECRET_PATTERNS)) {
      for (const match of line.matchAll(pattern)) {
        findings.push({ line: index + 1, kind, value: match[0] });
      }
    }
    for (const [kind, pattern] of Object.entries(PHI_PATTERNS)) {
      for (const match of line.matchAll(pattern)) {
        // Check the value with a little context, so that "1-800-..." is recognized.
        const context = line.slice(Math.max(0, match.index - 6), match.index + match[0].length + 2);
        if (!isAllowed(match[0]) && !isAllowed(context)) {
          findings.push({ line: index + 1, kind, value: match[0] });
        }
      }
    }
  });
  return findings;
}

function trackedFiles() {
  const output = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard"],
    { cwd: REPO_ROOT, encoding: "utf8" },
  );
  return output
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => path.join(REPO_ROOT, line));
}

function redact(value) {
  return value.length > 8 ? `${value.slice(0, 4)}...` : "...";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files =
    process.argv.length > 2
      ? process.argv.slice(2).map((file) => path.resolve(file))
      : trackedFiles();
  let failures = 0;
  for (const file of files) {
    if (SKIP_SUFFIXES.has(path.extname(file)) || SKIP_NAMES.has(path.basename(file))) {
      continue;
    }
    let text;
    try {
      if (!statSync(file).isFile()) {
        continue;
      }
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    for (const finding of scanText(text)) {
      failures += 1;
      // Print only the start of the value, so that the log does not repeat a secret.
      console.log(
        `${path.relative(REPO_ROOT, file)}:${finding.line}: ${finding.kind}: ${redact(finding.value)}`,
      );
    }
  }
  if (failures > 0) {
    console.error(
      `\n${failures} finding(s). Remove the value, or if it is a synthetic test value, ` +
        `use a reserved example value or mark the line with \`${ALLOW_MARKER}\`.`,
    );
    process.exit(1);
  }
  console.log("No keys or PHI patterns found.");
}
