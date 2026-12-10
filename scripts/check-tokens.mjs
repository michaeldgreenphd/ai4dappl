#!/usr/bin/env node
/*
 * Fails when a style uses a raw color, a raw font size, a raw font family or
 * a raw corner radius outside src/styles/tokens.css. It also checks that the
 * token file keeps one type scale of at most five sizes and one radius.
 *
 * Usage: node scripts/check-tokens.mjs [directory]
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TOKEN_FILE = path.join("src", "styles", "tokens.css");

const CSS_RULES = [
  { name: "raw color", pattern: /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\(/ },
  { name: "raw font size", pattern: /font-size\s*:(?!\s*(?:var\(--text-|inherit))/ },
  { name: "raw font family", pattern: /font-family\s*:(?!\s*(?:var\(--font-|inherit))/ },
  { name: "raw corner radius", pattern: /border(?:-[a-z]+)*-radius\s*:(?!\s*(?:var\(--radius\)|0\s*;))/ },
  { name: "font shorthand", pattern: /(?:^|[;{\s])font\s*:(?!\s*inherit)/ },
];

const TSX_RULES = [
  { name: "raw color", pattern: /["'`]#[0-9a-fA-F]{3,8}["'`]|\b(?:rgb|rgba|hsl|hsla)\(\s*\d/ },
  { name: "raw font size", pattern: /\bfontSize\s*[:=](?!\s*["'`]var\(--text-)/ },
  { name: "raw corner radius", pattern: /\bborderRadius\s*[:=](?!\s*["'`]var\(--radius\))/ },
];

function listFiles(directory) {
  const found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      found.push(...listFiles(full));
    } else {
      found.push(full);
    }
  }
  return found;
}

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
}

export function checkTokens(root) {
  const problems = [];
  const sourceDirectory = path.join(root, "src");
  const tokenPath = path.join(root, TOKEN_FILE);

  for (const file of listFiles(sourceDirectory)) {
    if (file === tokenPath || file.endsWith(".d.ts")) {
      continue;
    }
    const isCss = file.endsWith(".css");
    const isCode = file.endsWith(".tsx") || file.endsWith(".ts");
    if (!isCss && !isCode) {
      continue;
    }
    const rules = isCss ? CSS_RULES : TSX_RULES;
    const lines = stripComments(readFileSync(file, "utf8")).split("\n");
    lines.forEach((line, index) => {
      for (const rule of rules) {
        if (rule.pattern.test(line)) {
          problems.push(`${path.relative(root, file)}:${index + 1}: ${rule.name}: ${line.trim()}`);
        }
      }
    });
  }

  const tokens = stripComments(readFileSync(tokenPath, "utf8"));
  const sizes = tokens.match(/--text-[a-z0-9]+\s*:/g) ?? [];
  if (sizes.length > 5) {
    problems.push(`${TOKEN_FILE}: the type scale has ${sizes.length} sizes; the limit is 5`);
  }
  const radii = tokens.match(/--radius[a-z0-9-]*\s*:/g) ?? [];
  if (radii.length !== 1) {
    problems.push(`${TOKEN_FILE}: expected one corner radius token, found ${radii.length}`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2] ?? ".");
  const problems = checkTokens(root);
  if (problems.length > 0) {
    console.error("Styles must use the tokens in src/styles/tokens.css:");
    for (const problem of problems) {
      console.error(`  ${problem}`);
    }
    process.exit(1);
  }
  console.log("Token check passed.");
}
