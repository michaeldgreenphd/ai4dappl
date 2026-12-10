#!/usr/bin/env node
/*
 * Builds the static demo for GitHub Pages into the `out` folder.
 *
 * The demo has no backend, no API keys and no secrets. It runs on bundled
 * synthetic fixtures (src/demo/). This script
 * 1. runs `next build` with DEMO_MODE=true and without BACKEND_URL,
 * 2. adds .nojekyll, so that GitHub Pages serves the _next folder as it is,
 * 3. checks the result with scripts/check-demo-bundle.mjs.
 *
 * It does not run scripts/check-auth-mode.mjs. That guard belongs to the full
 * application (`npm run build`), which talks to a real backend. The demo talks
 * to no backend, so there is no login mode to check.
 *
 * DEMO_BASE_PATH sets the path that the site is served under. The default is
 * /ai4dappl, the path of the project page on GitHub Pages.
 */
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkDemoBundle } from "./check-demo-bundle.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(REPO_ROOT, "out");

const env = { ...process.env, DEMO_MODE: "true" };
delete env.BACKEND_URL;

rmSync(OUT, { recursive: true, force: true });
const next = path.join(REPO_ROOT, "node_modules", "next", "dist", "bin", "next");
const build = spawnSync(process.execPath, [next, "build"], {
  cwd: REPO_ROOT,
  env,
  stdio: "inherit",
});
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}
writeFileSync(path.join(OUT, ".nojekyll"), "");

const result = checkDemoBundle(OUT);
if (!result.ok) {
  console.error(result.problems.join("\n"));
  console.error("\nThe demo build must not be published.");
  process.exit(1);
}
console.log(
  `Demo build written to out/. Checked ${result.files} files: no keys, no secret values, ` +
    "no backend address, no server route.",
);
