#!/usr/bin/env node
/*
 * Checks the static demo (the `out` folder) before it is published.
 *
 * The demo is a public site. This script fails when the folder holds
 * - a value that looks like an API key or a private key,
 * - the value of a build-time environment variable whose name says that it is
 *   a key, a token, a secret or a password,
 * - the address of a backend,
 * - a route that needs a server.
 *
 * `npm run build:demo` runs it after the build. Usage:
 *   node scripts/check-demo-bundle.mjs [folder]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SECRET_PATTERNS } from "./check-secrets-phi.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEXT_SUFFIXES = new Set([".html", ".js", ".css", ".json", ".txt", ".map", ".xml", ".svg"]);
const BACKEND_ADDRESSES = [/localhost:8000/g, /127\.0\.0\.1:8000/g, /0\.0\.0\.0:8000/g];
const SECRET_NAME = /KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL/i;
const MIN_SECRET_LENGTH = 8;

function filesUnder(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? filesUnder(full) : [full];
  });
}

/* The values that must not appear: secrets of the build environment and the
 * backend address that the full application would use. */
export function forbiddenValues(env = process.env) {
  const values = [];
  for (const [name, value] of Object.entries(env)) {
    if (value && value.length >= MIN_SECRET_LENGTH && SECRET_NAME.test(name)) {
      values.push({ kind: `Value of ${name}`, value });
    }
  }
  if (env.BACKEND_URL) {
    values.push({ kind: "Value of BACKEND_URL", value: env.BACKEND_URL });
  }
  return values;
}

export function scanBundleText(text, forbidden = []) {
  const findings = [];
  for (const [kind, pattern] of Object.entries(SECRET_PATTERNS)) {
    for (const match of text.matchAll(pattern)) {
      findings.push({ kind, value: match[0] });
    }
  }
  for (const pattern of BACKEND_ADDRESSES) {
    for (const match of text.matchAll(pattern)) {
      findings.push({ kind: "Backend address", value: match[0] });
    }
  }
  for (const { kind, value } of forbidden) {
    if (text.includes(value)) {
      findings.push({ kind, value });
    }
  }
  return findings;
}

export function checkDemoBundle(folder, env = process.env) {
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    return {
      ok: false,
      files: 0,
      problems: [`${folder} does not exist. Run the demo build first.`],
    };
  }
  const problems = [];
  if (existsSync(path.join(folder, "api"))) {
    problems.push("The folder has an api directory. The demo must not hold a server route.");
  }
  const forbidden = forbiddenValues(env);
  const files = filesUnder(folder).filter((file) => TEXT_SUFFIXES.has(path.extname(file)));
  for (const file of files) {
    for (const finding of scanBundleText(readFileSync(file, "utf8"), forbidden)) {
      // Print only the start of the value, so that the log does not repeat a secret.
      const shown = finding.kind.startsWith("Value of") ? "" : `: ${finding.value.slice(0, 12)}...`;
      problems.push(`${path.relative(folder, file)}: ${finding.kind}${shown}`);
    }
  }
  return { ok: problems.length === 0, files: files.length, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = path.resolve(process.argv[2] ?? path.join(REPO_ROOT, "out"));
  const result = checkDemoBundle(folder);
  if (!result.ok) {
    console.error(result.problems.join("\n"));
    console.error(`\nThe demo in ${folder} must not be published.`);
    process.exit(1);
  }
  console.log(
    `Checked ${result.files} files in ${path.relative(REPO_ROOT, folder) || "."}: ` +
      "no keys, no secret values, no backend address, no server route.",
  );
}
