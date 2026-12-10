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
// @ts-expect-error The scripts are plain JavaScript modules without types.
import * as contrast from "../scripts/lib/contrast.mjs";

const { composite, contrastRatio, parseColor, requiredTextRatio, toHex } = contrast;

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
  /* A token file with the scales that the check expects. */
  const TOKENS = `:root {
    --color-text: #111111;
    --text-secondary: 0.875rem; --text-body: 1rem; --text-subheading: 1.125rem;
    --text-section: 1.375rem; --text-page: 1.75rem;
    --leading-secondary: 1.25rem; --leading-body: 1.5rem; --leading-subheading: 1.625rem;
    --leading-section: 1.75rem; --leading-page: 2.125rem;
    --weight-regular: 400; --weight-strong: 600;
    --space-1: 0.25rem; --space-2: 0.5rem; --space-3: 0.75rem; --space-4: 1rem;
    --space-6: 1.5rem; --space-8: 2rem; --space-12: 3rem; --space-hair: 0.125rem;
    --radius-none: 0; --radius-small: 2px; --radius-control: 4px; --radius-overlay: 6px; --radius-round: 50%;
    --motion-fade: 120ms;
  }`;

  function project(css: string, tokens = TOKENS): string {
    const root = mkdtempSync(path.join(tmpdir(), "tokens-"));
    mkdirSync(path.join(root, "src", "styles"), { recursive: true });
    writeFileSync(path.join(root, "src", "styles", "tokens.css"), tokens);
    writeFileSync(path.join(root, "src", "page.module.css"), css);
    return root;
  }

  it("passes when styles use tokens", () => {
    const root = project(
      `.a {
        color: var(--color-text);
        font-size: var(--text-body);
        line-height: var(--leading-body);
        font-weight: var(--weight-strong);
        padding: var(--space-2) 0;
        border-radius: var(--radius-control);
        transition: opacity var(--motion-fade);
      }`,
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

  it.each([
    [".a { font-weight: 700; }", "raw font weight"],
    [".a { line-height: 1.4; }", "raw line height"],
    [".a { font-family: Georgia, serif; }", "raw font family"],
    [".a { font: 14px/1.4 Georgia; }", "font shorthand"],
    [".a { box-shadow: 0 1px 2px black; }", "raw shadow"],
    [".a { background: linear-gradient(white, black); }", "gradient"],
    [".a { transition: opacity 300ms; }", "raw duration"],
    [".a { padding: 10px; }", "spacing outside the scale"],
    [".a { margin-top: 1.3rem; }", "spacing outside the scale"],
    [".a { gap: var(--space-2) 5px; }", "spacing outside the scale"],
  ])("fails on %s", (css, problem) => {
    const problems: string[] = checkTokens(project(css));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(problem);
  });

  it("fails on a font size without the line height of the same pair", () => {
    const alone: string[] = checkTokens(project(".a { font-size: var(--text-secondary); }"));
    expect(alone).toHaveLength(1);
    expect(alone[0]).toContain("add line-height: var(--leading-secondary)");

    const mixed: string[] = checkTokens(
      project(".a { font-size: var(--text-secondary); line-height: var(--leading-body); }"),
    );
    expect(mixed).toHaveLength(1);
  });

  it("fails on a token that the token file does not define", () => {
    const problems: string[] = checkTokens(project(".a { color: var(--color-brand); }"));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("unknown token: --color-brand");
  });

  it("accepts a custom property that the same file defines", () => {
    const css = ".a { --local-size: var(--space-2); width: var(--local-size); }";
    expect(checkTokens(project(css))).toEqual([]);
  });

  it("fails when the token file gains a sixth type size or a third weight", () => {
    const sixth = TOKENS.replace("--text-page:", "--text-display: 3rem; --text-page:");
    const sizes: string[] = checkTokens(project(".a { color: var(--color-text); }", sixth));
    expect(sizes).toHaveLength(1);
    expect(sizes[0]).toContain("the type sizes must be exactly");

    const third = TOKENS.replace("--weight-strong:", "--weight-medium: 500; --weight-strong:");
    const weights: string[] = checkTokens(project(".a { color: var(--color-text); }", third));
    expect(weights).toHaveLength(1);
    expect(weights[0]).toContain("the font weights must be exactly");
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
    const root = folder({
      "index.html": "<p>Demo</p>",
      "_next/static/a.js": "console.log(1)",
    });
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
    const env = {
      EXPORT_API_TOKEN: "synthetic-token-value",
      PATH: "/usr/bin",
      SHORT_KEY: "abc",
    };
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
    const withAddress = folder({
      "a.js": 'const url = "https://backend.example.com";',
    });
    expect(checkDemoBundle(withAddress, env).ok).toBe(false);
    const withRoute = folder({
      "index.html": "<p>Demo</p>",
      "api/v1/meta": "{}",
    });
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

describe("contrast arithmetic", () => {
  it("gives the two ends of the scale", () => {
    const black = parseColor("#000000");
    const white = parseColor("#fff");
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(contrastRatio(white, white)).toBeCloseTo(1, 5);
  });

  it("gives the same figure in either order", () => {
    const text = parseColor("#53605a");
    const paper = parseColor("rgb(250, 250, 248)");
    expect(contrastRatio(text, paper)).toBeCloseTo(contrastRatio(paper, text), 10);
    // A known pair: #767676 on white is the usual example of 4.54 to 1.
    expect(contrastRatio(parseColor("#767676"), parseColor("#ffffff"))).toBeCloseTo(4.54, 2);
  });

  it("reads the color formats of a computed style", () => {
    expect(parseColor("rgba(0, 107, 94, 0.5)")).toEqual({ r: 0, g: 107, b: 94, a: 0.5 });
    expect(parseColor("rgb(32 38 36 / 12%)")).toBeNull();
    expect(parseColor("transparent")).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseColor("not a color")).toBeNull();
  });

  it("paints a color that is partly transparent over the color below it", () => {
    const half = { r: 0, g: 0, b: 0, a: 0.5 };
    expect(toHex(composite(half, parseColor("#ffffff")))).toBe("#808080");
  });

  it("asks for 4.5 to 1 below 24px, also for the strong weight of this interface", () => {
    expect(requiredTextRatio(16, 400)).toBe(4.5);
    expect(requiredTextRatio(22, 600)).toBe(4.5);
    expect(requiredTextRatio(19, 700)).toBe(3);
    expect(requiredTextRatio(24, 400)).toBe(3);
  });
});
