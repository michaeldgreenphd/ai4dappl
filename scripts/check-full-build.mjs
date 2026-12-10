#!/usr/bin/env node
/*
 * Checks that the full application (the `.next` folder) does not carry the
 * mock backend of the demo or its fixtures.
 *
 * The mock backend belongs to the demo build only (`npm run build:demo`). It
 * is loaded behind a condition that is constant at build time, so the bundler
 * leaves it out of `npm run build`. This script runs after that build and
 * fails when one of the texts below is found, which would mean that the
 * condition no longer works.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// One text from each part of the demo: the chat script, the mock backend and
// the fixtures.
export const DEMO_MARKERS = [
  "Scripted demo reply",
  "demo backend refused the request",
  "Heavy arm and nausea after dinner",
];

function filesUnder(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "cache" ? [] : filesUnder(full);
    }
    return /\.(?:js|html|json|rsc|txt)$/.test(entry.name) ? [full] : [];
  });
}

export function checkFullBuild(folder) {
  if (!existsSync(folder)) {
    return { ok: false, problems: [`${folder} does not exist. Run the build first.`] };
  }
  const problems = [];
  for (const file of filesUnder(folder)) {
    const text = readFileSync(file, "utf8");
    for (const marker of DEMO_MARKERS) {
      if (text.includes(marker)) {
        problems.push(`${path.relative(folder, file)} contains "${marker}"`);
      }
    }
  }
  return { ok: problems.length === 0, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = path.resolve(process.argv[2] ?? path.join(REPO_ROOT, ".next"));
  const result = checkFullBuild(folder);
  if (!result.ok) {
    console.error(result.problems.join("\n"));
    console.error("\nThe full application must not carry the mock backend of the demo.");
    process.exit(1);
  }
  console.log("The build does not carry the mock backend of the demo or its fixtures.");
}
