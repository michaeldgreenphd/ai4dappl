// Generate the typed API client from the backend's openapi.json.
//
// Usage: npm run generate:api
// By default the file is read from ../ai4dappl-backend/openapi.json. Set
// BACKEND_OPENAPI to use another path or a URL.
//
// The output, src/api/schema.d.ts, is committed. Do not edit it by hand.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = process.env.BACKEND_OPENAPI ?? path.join(root, "..", "ai4dappl-backend", "openapi.json");
const output = path.join(root, "src", "api", "schema.d.ts");
const stamp = path.join(root, "src", "api", "contract.json");

if (!/^https?:/.test(source) && !existsSync(source)) {
  console.error(
    `Cannot find the API contract at ${source}.\n` +
      "Check out ai4dappl-backend next to this repo, or set BACKEND_OPENAPI.",
  );
  process.exit(1);
}

const bin = path.join(root, "node_modules", ".bin", "openapi-typescript");
execFileSync(bin, [source, "--output", output], { stdio: "inherit" });

// Record which contract the client was generated from, so that a reviewer can
// tell whether the two repos match.
if (!/^https?:/.test(source)) {
  const text = readFileSync(source, "utf8");
  const contract = JSON.parse(text);
  writeFileSync(
    stamp,
    JSON.stringify(
      {
        api_version: contract.info?.version ?? null,
        sha256: createHash("sha256").update(text).digest("hex"),
      },
      null,
      2,
    ) + "\n",
  );
}
console.log(`Wrote ${path.relative(root, output)}`);
