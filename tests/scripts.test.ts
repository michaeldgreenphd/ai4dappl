import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

// @ts-expect-error The scripts are plain JavaScript modules without types.
import { checkAuthMode } from "../scripts/check-auth-mode.mjs";
// @ts-expect-error The scripts are plain JavaScript modules without types.
import { scanText } from "../scripts/check-secrets-phi.mjs";
// @ts-expect-error The scripts are plain JavaScript modules without types.
import { checkTokens } from "../scripts/check-tokens.mjs";

function metaResponse(body: unknown, ok = true) {
  return async () => ({ ok, status: ok ? 200 : 500, json: async () => body });
}

describe("production build guard", () => {
  it("skips the check for a development or test build", async () => {
    for (const appEnv of ["development", "test"]) {
      const result = await checkAuthMode({
        env: { APP_ENV: appEnv },
        fetchImpl: async () => {
          throw new Error("the backend must not be asked");
        },
      });
      expect(result.ok).toBe(true);
    }
  });

  it("stops a production build when the backend is in open login mode", async () => {
    const result = await checkAuthMode({
      env: {},
      fetchImpl: metaResponse({ auth_mode: "open", open_login: true }),
    });
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/open login/i);
  });

  it("stops a production build when the backend cannot be reached", async () => {
    const result = await checkAuthMode({
      env: { APP_ENV: "production" },
      fetchImpl: async () => {
        throw new Error("connection refused");
      },
    });
    expect(result.ok).toBe(false);
  });

  it("allows a production build when the backend is not in open login mode", async () => {
    const result = await checkAuthMode({
      env: { APP_ENV: "production" },
      fetchImpl: metaResponse({ auth_mode: "sso", open_login: false }),
    });
    expect(result.ok).toBe(true);
  });
});

describe("token check", () => {
  function project(css: string): string {
    const root = mkdtempSync(path.join(tmpdir(), "tokens-"));
    mkdirSync(path.join(root, "src", "styles"), { recursive: true });
    writeFileSync(
      path.join(root, "src", "styles", "tokens.css"),
      ":root { --text-md: 1rem; --radius: 6px; --color-text: #111111; }",
    );
    writeFileSync(path.join(root, "src", "page.module.css"), css);
    return root;
  }

  it("passes when styles use tokens", () => {
    const root = project(
      ".a { color: var(--color-text); font-size: var(--text-md); border-radius: var(--radius); }",
    );
    expect(checkTokens(root)).toEqual([]);
  });

  it("fails on a raw color, a raw font size and a raw radius", () => {
    const root = project(".a { color: #ff0000; }\n.b { font-size: 14px; }\n.c { border-radius: 4px; }");
    const problems: string[] = checkTokens(root);
    expect(problems).toHaveLength(3);
    expect(problems[0]).toContain("raw color");
    expect(problems[1]).toContain("raw font size");
    expect(problems[2]).toContain("raw corner radius");
  });

  it("passes on this repo", () => {
    expect(checkTokens(path.resolve(import.meta.dirname, ".."))).toEqual([]);
  });
});

describe("key and PHI scan", () => {
  it("finds a key pattern and a phone number", () => {
    const key = ["sk", "ant", "a".repeat(30)].join("-");
    const phone = ["415", "867", "5309"].join("-");
    const findings: { kind: string }[] = scanText(`key = ${key}\ncall ${phone}`);
    const kinds = findings.map((finding) => finding.kind);
    expect(kinds).toContain("Anthropic API key");
    expect(kinds).toContain("Phone number");
  });

  it("accepts reserved example values and the Poison Control number", () => {
    const text = "call 415-555-0134 or write to pat@example.com or call 1-800-222-1222";
    expect(scanText(text)).toEqual([]);
  });
});
