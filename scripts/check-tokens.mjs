#!/usr/bin/env node
/*
 * Fails when a style leaves the design system in src/styles/tokens.css.
 *
 * Outside the token file a style must not hold a raw color, font size, font
 * family, font weight, line height, corner radius, shadow or duration, and
 * margins, paddings and gaps must use the spacing scale. A rule that sets a
 * font size must set the line height of the same pair.
 *
 * A style may only name a token that the token file defines.
 *
 * The script also checks that the token file keeps one type scale of five
 * pairs, two weights, one spacing scale and four corner radii.
 *
 * Usage: node scripts/check-tokens.mjs [directory]
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TOKEN_FILE = path.join("src", "styles", "tokens.css");

const TYPE_SIZES = ["secondary", "body", "subheading", "section", "page"];
const WEIGHTS = ["regular", "strong"];
const SPACES = ["1", "2", "3", "4", "6", "8", "12", "hair"];
const RADII = ["none", "small", "control", "overlay", "round"];

// A length that is not zero, for example 2px, 0.3em or 1.5rem.
const RAW_LENGTH = /(?<![\w.-])(?:\d*\.\d+|[1-9]\d*)(?:px|rem|em|ch|vw|vh)\b/;

const CSS_RULES = [
  {
    name: "raw color",
    pattern: /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\(/,
  },
  {
    name: "raw font size",
    pattern: /font-size\s*:(?!\s*(?:var\(--text-|inherit))/,
  },
  {
    name: "raw font family",
    pattern: /font-family\s*:(?!\s*(?:var\(--font-|inherit))/,
  },
  {
    name: "raw font weight",
    pattern: /font-weight\s*:(?!\s*(?:var\(--weight-|inherit))/,
  },
  {
    name: "raw line height",
    pattern: /line-height\s*:(?!\s*(?:var\(--leading-|inherit))/,
  },
  {
    name: "raw corner radius",
    pattern: /border(?:-[a-z]+)*-radius\s*:(?!\s*(?:var\(--radius-[a-z]+\)\s*;|0\s*;))/,
  },
  { name: "font shorthand", pattern: /(?:^|[;{\s])font\s*:(?!\s*inherit)/ },
  {
    name: "raw shadow",
    pattern: /box-shadow\s*:(?!\s*(?:none|var\(--shadow-overlay\)|0 0 0 var\(--))/,
  },
  { name: "gradient", pattern: /gradient\(/ },
  {
    name: "raw duration",
    pattern: /(?:transition|animation)(?:-duration)?\s*:(?!\s*none)(?![^;]*var\(--motion-)/,
  },
];

// A margin, padding or gap declaration, with its value in the first group.
const SPACING_DECLARATION =
  /(?:^|[;{\s])(?:margin|padding|gap|row-gap|column-gap)(?:-[a-z]+)*\s*:([^;}]*)/g;

const TSX_RULES = [
  {
    name: "raw color",
    pattern: /["'`]#[0-9a-fA-F]{3,8}["'`]|\b(?:rgb|rgba|hsl|hsla)\(\s*\d/,
  },
  {
    name: "raw font size",
    pattern: /\bfontSize\s*[:=](?!\s*["'`]var\(--text-)/,
  },
  {
    name: "raw corner radius",
    pattern: /\bborderRadius\s*[:=](?!\s*["'`]var\(--radius-)/,
  },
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

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

/* A rule that sets a font size also sets the line height of the same pair. */
function checkPairs(text, relative) {
  const problems = [];
  for (const block of text.matchAll(/\{([^{}]*)\}/g)) {
    const body = block[1];
    const size = body.match(/font-size\s*:\s*var\(--text-([a-z]+)\)/);
    if (size === null) {
      continue;
    }
    const leading = body.match(/line-height\s*:\s*var\(--leading-([a-z]+)\)/);
    if (leading === null || leading[1] !== size[1]) {
      problems.push(
        `${relative}:${lineOf(text, block.index + block[0].indexOf("font-size"))}: ` +
          `font size without its line height: add line-height: var(--leading-${size[1]})`,
      );
    }
  }
  return problems;
}

function checkTokenFile(tokens) {
  const problems = [];
  const names = (prefix) =>
    [...tokens.matchAll(new RegExp(`--${prefix}-([a-z0-9]+)\\s*:`, "g"))].map((match) => match[1]);
  const expectSet = (prefix, expected, what) => {
    const found = names(prefix);
    if (found.length !== expected.length || expected.some((name) => !found.includes(name))) {
      problems.push(
        `${TOKEN_FILE}: ${what} must be exactly ${expected.map((name) => `--${prefix}-${name}`).join(", ")}; ` +
          `found ${found.map((name) => `--${prefix}-${name}`).join(", ") || "none"}`,
      );
    }
  };
  expectSet("text", TYPE_SIZES, "the type sizes");
  expectSet("leading", TYPE_SIZES, "the line heights");
  expectSet("weight", WEIGHTS, "the font weights");
  expectSet("space", SPACES, "the spacing scale");
  expectSet("radius", RADII, "the corner radii");
  return problems;
}

/* The custom properties that a file defines, for example --color-text. */
function definedIn(text) {
  return new Set([...text.matchAll(/(--[a-z][a-z0-9-]*)\s*:/g)].map((match) => match[1]));
}

/* A style names only tokens that exist. A typing error would otherwise give a
   style no value, without any message. */
function checkReferences(text, relative, tokens) {
  const local = definedIn(text);
  const problems = [];
  for (const use of text.matchAll(/var\(\s*(--[a-z][a-z0-9-]*)/g)) {
    if (!tokens.has(use[1]) && !local.has(use[1])) {
      problems.push(`${relative}:${lineOf(text, use.index)}: unknown token: ${use[1]}`);
    }
  }
  return problems;
}

export function checkTokens(root) {
  const problems = [];
  const sourceDirectory = path.join(root, "src");
  const tokenPath = path.join(root, TOKEN_FILE);
  const tokenText = stripComments(readFileSync(tokenPath, "utf8"));
  const tokens = definedIn(tokenText);

  for (const file of listFiles(sourceDirectory)) {
    if (file === tokenPath || file.endsWith(".d.ts")) {
      continue;
    }
    const isCss = file.endsWith(".css");
    const isCode = file.endsWith(".tsx") || file.endsWith(".ts");
    if (!isCss && !isCode) {
      continue;
    }
    const relative = path.relative(root, file);
    const text = stripComments(readFileSync(file, "utf8"));
    const rules = isCss ? CSS_RULES : TSX_RULES;
    text.split("\n").forEach((line, index) => {
      for (const rule of rules) {
        if (rule.pattern.test(line)) {
          problems.push(`${relative}:${index + 1}: ${rule.name}: ${line.trim()}`);
        }
      }
      if (isCss) {
        for (const declaration of line.matchAll(SPACING_DECLARATION)) {
          if (RAW_LENGTH.test(declaration[1].replace(/var\([^)]*\)/g, ""))) {
            problems.push(`${relative}:${index + 1}: spacing outside the scale: ${line.trim()}`);
          }
        }
      }
    });
    if (isCss) {
      problems.push(...checkPairs(text, relative));
    }
    problems.push(...checkReferences(text, relative, tokens));
  }

  problems.push(...checkTokenFile(tokenText));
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
