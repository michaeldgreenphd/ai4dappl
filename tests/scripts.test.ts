import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

// @ts-expect-error The scripts are plain JavaScript modules without types.
import { checkAuthMode } from "../scripts/check-auth-mode.mjs";
// @ts-expect-error The scripts are plain JavaScript modules without types.
import { checkDemoBundle, forbiddenValues, scanBundleText } from "../scripts/check-demo-bundle.mjs";
// @ts-expect-error The scripts are plain JavaScript modules without types.
import { checkFullBuild, DEMO_MARKERS } from "../scripts/check-full-build.mjs";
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

  it("refuses DEMO_MODE, so that no setting turns the full build into a demo", async () => {
    for (const appEnv of [undefined, "development", "test", "production"]) {
      const result = await checkAuthMode({
        env: { DEMO_MODE: "true", APP_ENV: appEnv },
        fetchImpl: metaResponse({ auth_mode: "sso", open_login: false }),
      });
      expect(result.ok).toBe(false);
      expect(result.message).toMatch(/build:demo/);
    }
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
    const root = project(
      ".a { color: #ff0000; }\n.b { font-size: 14px; }\n.c { border-radius: 4px; }",
    );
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

describe("demo bundle check", () => {
  // The fake values are built from parts, so that this file does not hold a
  // string that the repository scan reads as a key.
  const fakeKey = ["sk", "ant", "api03", "A".repeat(24)].join("-");

  function folder(files: Record<string, string>): string {
    const root = mkdtempSync(path.join(tmpdir(), "demo-out-"));
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
      writeFileSync(path.join(root, name), text);
    }
    return root;
  }

  it("passes a folder with pages and scripts only", () => {
    const root = folder({ "index.html": "<p>Demo</p>", "_next/static/a.js": "console.log(1)" });
    expect(checkDemoBundle(root, {})).toMatchObject({ ok: true, files: 2 });
  });

  it("finds a value that looks like a key", () => {
    // The value fits more than one pattern, so the scan reports it more than once.
    const findings: { kind: string }[] = scanBundleText(`const key = "${fakeKey}";`);
    expect(findings.map((finding) => finding.kind)).toContain("Anthropic API key");
    const root = folder({ "_next/static/a.js": `const key = "${fakeKey}";` });
    const result = checkDemoBundle(root, {});
    expect(result.ok).toBe(false);
    // The report shows the start of the value only.
    expect(result.problems.join("\n")).not.toContain(fakeKey);
  });

  it("finds the value of a secret of the build environment without printing it", () => {
    const env = { EXPORT_API_TOKEN: "synthetic-token-value", PATH: "/usr/bin", SHORT_KEY: "abc" };
    expect(forbiddenValues(env)).toEqual([
      { kind: "Value of EXPORT_API_TOKEN", value: "synthetic-token-value" },
    ]);
    const root = folder({ "index.html": "<p>synthetic-token-value</p>" });
    const result = checkDemoBundle(root, env);
    expect(result.ok).toBe(false);
    expect(result.problems.join("\n")).not.toContain("synthetic-token-value");
  });

  it("finds a backend address and a server route", () => {
    expect(scanBundleText('fetch("http://localhost:8000/api/v1/meta")')).toHaveLength(1);
    const env = { BACKEND_URL: "https://backend.example.com" };
    const withAddress = folder({ "a.js": 'const url = "https://backend.example.com";' });
    expect(checkDemoBundle(withAddress, env).ok).toBe(false);
    const withRoute = folder({ "index.html": "<p>Demo</p>", "api/v1/meta": "{}" });
    expect(checkDemoBundle(withRoute, {}).ok).toBe(false);
  });

  it("fails when the folder is missing", () => {
    expect(checkDemoBundle(path.join(tmpdir(), "no-such-demo-folder"), {}).ok).toBe(false);
  });
});

describe("full build check", () => {
  it("fails when the full application carries a part of the demo", () => {
    const root = mkdtempSync(path.join(tmpdir(), "next-"));
    mkdirSync(path.join(root, "server"), { recursive: true });
    writeFileSync(path.join(root, "server", "page.js"), "const a = 1;");
    expect(checkFullBuild(root).ok).toBe(true);
    writeFileSync(path.join(root, "server", "chunk.js"), `const text = "${DEMO_MARKERS[0]}";`);
    const result = checkFullBuild(root);
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain("chunk.js");
  });

  it("names texts that the demo sources really contain", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const folder = path.resolve(__dirname, "..", "src", "demo");
    const sources = readdirSync(folder)
      .map((name) => readFileSync(path.join(folder, name), "utf8"))
      .join("\n");
    for (const marker of DEMO_MARKERS) {
      expect(sources, marker).toContain(marker);
    }
  });
});
