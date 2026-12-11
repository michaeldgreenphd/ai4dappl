/*
 * Checks the contrast of every pair of text color and background color that
 * the static demo shows, against WCAG 2.2 level AA.
 *
 *   npm run build:demo
 *   npm run contrast
 *
 * The check opens every screen of the demo in a browser, in the states of the
 * walk in scripts/lib/demo-tour.mjs, and reads the colors from the computed
 * styles of the page. It covers:
 *
 * - text: 4.5 to 1, including headings (rule 05);
 * - the boundary or fill of each control, chart marks and the marks of the
 *   selected state: 3 to 1 against the color next to them (1.4.11);
 * - the focus ring against every background that the pages use (1.4.11);
 * - the hover colors, computed from the token values, because the walk does
 *   not move a pointer over every element.
 *
 * It writes docs/design-contrast.md and it fails when a pair is below its
 * figure. Limits: a control that cannot be used is listed but not required
 * to pass, as in WCAG. Text over an image would not be measurable; the check
 * fails if it finds any. Rules between table rows and between sections are
 * not checked, because space separates the same things.
 */
import { readFileSync, writeFileSync } from "node:fs";

import { chromium } from "@playwright/test";

import { contrastRatio, parseColor, requiredTextRatio, toHex } from "./lib/contrast.mjs";
import { serveDemo } from "./lib/demo-site.mjs";
import { tour } from "./lib/demo-tour.mjs";

const REPORT = "docs/design-contrast.md";
const NON_TEXT_RATIO = 3;

/* The token names of the colors, for a report that a person can read. */
const tokenNames = new Map();
const tokens = {};
for (const match of readFileSync("src/styles/tokens.css", "utf8").matchAll(
  /--color-([a-z-]+):\s*(#[0-9a-f]{6})/g,
)) {
  tokens[match[1]] = match[2];
  tokenNames.set(match[2], [...(tokenNames.get(match[2]) ?? []), match[1]]);
}
const named = (hex) => (tokenNames.has(hex) ? `${tokenNames.get(hex).join(" or ")} (${hex})` : hex);

/* Runs in the page. Returns the colors as the browser computed them. */
function measurePage() {
  const parse = (value) => {
    const match = /rgba?\(([^)]+)\)/.exec(value);
    if (!match) {
      return null;
    }
    const parts = match[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  // The opaque color behind the content of an element: its own background
  // and those of its ancestors, painted over the white of the browser.
  const behind = (element) => {
    const layers = [];
    let image = false;
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== "none") {
        image = true;
      }
      const color = parse(style.backgroundColor);
      if (color && color.a > 0) {
        layers.push(color);
        if (color.a === 1) {
          break;
        }
      }
    }
    let result = { r: 255, g: 255, b: 255, a: 1 };
    for (const layer of layers.reverse()) {
      result = over(layer, result);
    }
    return { color: result, image };
  };
  const opacityOf = (element) => {
    let opacity = 1;
    for (let node = element; node; node = node.parentElement) {
      opacity *= Number(getComputedStyle(node).opacity);
    }
    return opacity;
  };
  const shown = (element) => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return style.visibility === "visible" && box.width >= 1 && box.height >= 1;
  };
  const unusable = (element) => element.closest("[disabled], [aria-disabled='true']") !== null;
  const painted = (style) => {
    const sides = ["Top", "Right", "Bottom", "Left"]
      .filter(
        (side) =>
          Number.parseFloat(style[`border${side}Width`]) > 0 &&
          style[`border${side}Style`] !== "none",
      )
      .map((side) => parse(style[`border${side}Color`]))
      .filter((color) => color && color.a > 0);
    return { border: sides[0] ?? null, fill: parse(style.backgroundColor) };
  };

  const text = [];
  const record = (element, sample) => {
    const style = getComputedStyle(element);
    const background = behind(element);
    const color = parse(style.color);
    const opacity = opacityOf(element);
    text.push({
      color: over({ ...color, a: color.a * opacity }, background.color),
      background: background.color,
      size: Number.parseFloat(style.fontSize),
      weight: Number(style.fontWeight),
      unusable: unusable(element),
      image: background.image,
      tag: element.tagName.toLowerCase(),
      sample,
    });
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue.replace(/\s+/g, " ").trim();
    const element = node.parentElement;
    if (!value || !element) {
      continue;
    }
    if (element.closest("script, style, noscript, option, .visually-hidden")) {
      continue;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    if (getComputedStyle(element).visibility !== "visible" || box.width < 1 || box.height < 1) {
      continue;
    }
    record(element, value.slice(0, 32));
  }
  // The text that a person types into a field has no text node.
  for (const field of document.querySelectorAll("input, textarea, select")) {
    if (shown(field) && !["radio", "checkbox", "file"].includes(field.type)) {
      record(field, "(typed text)");
    }
  }

  // Controls: the boundary or the fill tells a person where the control is.
  const controls = [];
  for (const control of document.querySelectorAll(
    "input, textarea, select, button, a.button, summary",
  )) {
    if (!shown(control) || control.closest(".visually-hidden")) {
      continue;
    }
    const style = getComputedStyle(control);
    const outside = behind(control.parentElement).color;
    const { border, fill } = painted(style);
    if (border === null && (fill === null || fill.a === 0)) {
      continue; // It reads as a link. Its text is in the text list.
    }
    const kind =
      control.tagName === "INPUT" && ["radio", "checkbox"].includes(control.type)
        ? `${control.type}${control.checked ? ", chosen" : ""}`
        : control.tagName.toLowerCase();
    controls.push({
      kind,
      border: border === null ? null : over(border, outside),
      fill: fill === null || fill.a === 0 ? null : over(fill, outside),
      outside,
      unusable: unusable(control),
    });
  }

  // Marks: the parts of a chart, and the marks of the chosen item in a list.
  const marks = [];
  const seen = new Set();
  for (const mark of document.querySelectorAll(
    "[role='img'] *, [aria-hidden='true'], [aria-hidden='true'] *, " +
      "[aria-current], [aria-pressed='true'], [aria-selected='true'], input:checked",
  )) {
    if (seen.has(mark) || !shown(mark)) {
      continue;
    }
    seen.add(mark);
    const chosen = mark.matches(
      "[aria-current], [aria-pressed='true'], [aria-selected='true'], input:checked",
    );
    if (!chosen && mark.textContent.trim() !== "") {
      continue; // Hidden text, for example an answer that is still arriving. Not a mark.
    }
    for (const [element, pseudo] of [
      [mark, null],
      [mark, "::before"],
    ]) {
      const style = getComputedStyle(element, pseudo);
      if (pseudo !== null && style.content === "none") {
        continue;
      }
      const { border, fill } = painted(style);
      if (border === null && (fill === null || fill.a === 0)) {
        continue;
      }
      // What the mark stands on: for a mark inside a control, the control.
      const outside = behind(pseudo === null ? element.parentElement : element).color;
      const selected = element.matches(
        "[aria-current], [aria-pressed='true'], [aria-selected='true']",
      );
      marks.push({
        kind: selected
          ? "mark of the chosen item"
          : element.matches("input")
            ? "mark inside a chosen radio button or checkbox"
            : "chart mark or icon",
        border: border === null ? null : over(border, outside),
        fill: fill === null || fill.a === 0 ? null : over(fill, outside),
        outside,
      });
    }
  }
  // The focus ring is drawn outside an element, with a gap in the surface
  // color. It stands on the color behind the parent of the element.
  const ringBackgrounds = [];
  for (const target of document.querySelectorAll(
    "a[href], button, input, select, textarea, summary, [tabindex]",
  )) {
    if (shown(target) && target.parentElement) {
      ringBackgrounds.push(behind(target.parentElement).color);
    }
  }
  return { text, controls, marks, ringBackgrounds };
}

const site = await serveDemo();
const browser = await chromium.launch();
const textPairs = new Map();
const nonText = new Map();
const backgrounds = new Set();
const problems = [];
let states = 0;

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const failures = await tour(
    page,
    site.url,
    async (name) => {
      // The pointer rests where the walk clicked last. Move it away, so that
      // no element is measured in its hover color by chance.
      await page.mouse.move(0, 0);
      await page.waitForTimeout(150);
      const found = await page.evaluate(measurePage);
      states += 1;
      for (const item of found.text) {
        const color = toHex(item.color);
        const background = toHex(item.background);
        if (item.image) {
          problems.push(`${name}: text over a background image (${item.sample})`);
        }
        const required = Math.max(4.5, requiredTextRatio(item.size, item.weight));
        const key = `${color} ${background} ${required}`;
        const pair = textPairs.get(key) ?? {
          color,
          background,
          required,
          ratio: contrastRatio(item.color, item.background),
          count: 0,
          usable: 0,
          sizes: new Set(),
          screens: new Set(),
          sample: `${item.tag}: ${item.sample}`,
        };
        pair.count += 1;
        pair.usable += item.unusable ? 0 : 1;
        pair.sizes.add(`${item.size}px${item.weight >= 600 ? " strong" : ""}`);
        pair.screens.add(name);
        textPairs.set(key, pair);
      }
      for (const color of found.ringBackgrounds) {
        backgrounds.add(toHex(color));
      }
      for (const item of [...found.controls, ...found.marks]) {
        const outside = toHex(item.outside);
        const border = item.border === null ? null : toHex(item.border);
        const fill = item.fill === null ? null : toHex(item.fill);
        const key = `${item.kind} ${border} ${fill} ${outside}`;
        const pair = nonText.get(key) ?? {
          kind: item.kind,
          border,
          fill,
          outside,
          borderRatio: item.border === null ? 0 : contrastRatio(item.border, item.outside),
          fillRatio: item.fill === null ? 0 : contrastRatio(item.fill, item.outside),
          count: 0,
          usable: 0,
          screens: new Set(),
        };
        pair.count += 1;
        pair.usable += item.unusable ? 0 : 1;
        pair.screens.add(name);
        nonText.set(key, pair);
      }
    },
    { narrow: width <= 768 },
  );
  problems.push(...failures.map((failure) => `The walk stopped at ${width}px: ${failure}`));
  await context.close();
}
await browser.close();
await site.close();

const figure = (ratio) => `${(Math.floor(ratio * 100) / 100).toFixed(2)} to 1`;
const screensOf = (set) => {
  const names = [...set].sort();
  return names.length > 3
    ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`
    : names.join(", ");
};
const lines = [
  "# Contrast of the interface colors",
  "",
  "`npm run contrast` writes this file. Do not edit it by hand.",
  "",
  `The check opened ${states} states of the demo screens at two widths (1440px and 390px) and read`,
  "every color from the computed styles of the page. The figures are the contrast ratios of",
  "WCAG 2.2. Level AA asks for 4.5 to 1 for text, 3 to 1 for large text (24px and larger), and",
  "3 to 1 for the boundary of a control, for a chart mark and for a focus ring.",
  "",
  "Rule 05 also requires 4.5 to 1 for large text.",
  "A ratio is rounded down. Token names come from `src/styles/tokens.css`.",
  "",
  "## Text",
  "",
  "| Text color | Background | Sizes | Ratio | Needed | Result | Found on |",
  "|---|---|---|---|---|---|---|",
];

const textRows = [...textPairs.values()].sort((a, b) => a.ratio - b.ratio);
for (const pair of textRows) {
  const pass = pair.ratio >= pair.required;
  const exempt = !pass && pair.usable === 0;
  if (!pass && !exempt) {
    problems.push(
      `Text ${named(pair.color)} on ${named(pair.background)}: ${figure(pair.ratio)}, ` +
        `needs ${pair.required} to 1 (${pair.sample}; ${screensOf(pair.screens)})`,
    );
  }
  const result = pass
    ? pair.usable === 0
      ? "Pass (a control that cannot be used)"
      : "Pass"
    : exempt
      ? "Not required (a control that cannot be used)"
      : "FAIL";
  lines.push(
    `| ${named(pair.color)} | ${named(pair.background)} | ${[...pair.sizes].sort().join(", ")} | ` +
      `${figure(pair.ratio)} | ${pair.required} to 1 | ${result} | ${screensOf(pair.screens)} |`,
  );
}

lines.push(
  "",
  "## Controls, chart marks and the marks of the chosen item",
  "",
  "A control or a mark passes when its boundary or its fill has 3 to 1 against the color next",
  "to it. The better of the two figures is the one that counts.",
  "",
  "| What | Boundary | Fill | Next to it | Boundary ratio | Fill ratio | Result | Found on |",
  "|---|---|---|---|---|---|---|---|",
);
const nonTextRows = [...nonText.values()].sort(
  (a, b) =>
    Math.max(a.borderRatio, a.fillRatio) - Math.max(b.borderRatio, b.fillRatio) ||
    a.kind.localeCompare(b.kind),
);
for (const pair of nonTextRows) {
  const best = Math.max(pair.borderRatio, pair.fillRatio);
  const pass = best >= NON_TEXT_RATIO;
  const exempt = !pass && pair.usable === 0 && !pair.kind.includes("mark");
  if (!pass && !exempt) {
    problems.push(
      `${pair.kind}: boundary ${pair.border ?? "none"}, fill ${pair.fill ?? "none"} next to ` +
        `${named(pair.outside)}: ${figure(best)}, needs 3 to 1 (${screensOf(pair.screens)})`,
    );
  }
  lines.push(
    `| ${pair.kind} | ${pair.border === null ? "none" : named(pair.border)} | ` +
      `${pair.fill === null ? "none" : named(pair.fill)} | ${named(pair.outside)} | ` +
      `${pair.border === null ? "" : figure(pair.borderRatio)} | ` +
      `${pair.fill === null ? "" : figure(pair.fillRatio)} | ` +
      `${pass ? "Pass" : exempt ? "Not required (cannot be used)" : "FAIL"} | ${screensOf(pair.screens)} |`,
  );
}

lines.push(
  "",
  "## Focus ring",
  "",
  "The focus ring has the text color. It is drawn outside the element, after a gap in the",
  "surface color, so it stands on the color behind the element. It must have 3 to 1 against",
  "each of these colors and against the gap.",
  "",
  "| Ring | Background | Ratio | Result |",
  "|---|---|---|---|",
);
const ring = parseColor(tokens.text);
backgrounds.add(tokens.surface);
for (const background of [...backgrounds].sort()) {
  const ratio = contrastRatio(ring, parseColor(background));
  if (ratio < NON_TEXT_RATIO) {
    problems.push(`Focus ring on ${named(background)}: ${figure(ratio)}, needs 3 to 1`);
  }
  lines.push(
    `| ${named(tokens.text)} | ${named(background)} | ${figure(ratio)} | ${ratio >= NON_TEXT_RATIO ? "Pass" : "FAIL"} |`,
  );
}

lines.push(
  "",
  "## Hover colors",
  "",
  "The walk does not move a pointer over each element, so these figures come from the token",
  "values. A link and a plain button take the hover color of the accent. A filled button takes",
  "it as its fill. A secondary button, a navigation link and a row of the category list take",
  "the subtle background.",
  "",
  "| Text color | Background | Ratio | Needed | Result |",
  "|---|---|---|---|---|",
);
const hoverPairs = [];
for (const pair of textRows) {
  if (pair.color === tokens.accent) {
    hoverPairs.push([tokens["accent-hover"], pair.background, pair.required]);
  }
}
hoverPairs.push([tokens["on-accent"], tokens["accent-hover"], 4.5]);
hoverPairs.push([tokens.text, tokens.subtle, 4.5]);
hoverPairs.push([tokens["text-secondary"], tokens.subtle, 4.5]);
const seenHover = new Set();
for (const [color, background, required] of hoverPairs) {
  const key = `${color} ${background} ${required}`;
  if (seenHover.has(key)) {
    continue;
  }
  seenHover.add(key);
  const ratio = contrastRatio(parseColor(color), parseColor(background));
  if (ratio < required) {
    problems.push(`Hover: ${named(color)} on ${named(background)}: ${figure(ratio)}`);
  }
  lines.push(
    `| ${named(color)} | ${named(background)} | ${figure(ratio)} | ${required} to 1 | ${ratio >= required ? "Pass" : "FAIL"} |`,
  );
}

/*
 * Every text color on every background color, from the token values. This
 * covers a pair that no state of the walk shows, for example a finding in the
 * title of an upload.
 */
const TEXT_COLORS = [
  "text",
  "text-secondary",
  "accent",
  "accent-hover",
  "error",
  "warning",
  "success",
];
const BACKGROUND_COLORS = [
  "paper",
  "surface",
  "subtle",
  "accent-tint",
  "error-tint",
  "warning-tint",
  "success-tint",
];
lines.push(
  "",
  "## Every text color on every background color",
  "",
  "These figures come from the token values, so they also cover a pair that no state of the",
  "walk shows. Each cell is the ratio of the text color of its row on the background of its",
  "column. Each one must reach 4.5 to 1.",
  "",
  `| Text color | ${BACKGROUND_COLORS.join(" | ")} |`,
  `|---|${BACKGROUND_COLORS.map(() => "---").join("|")}|`,
);
for (const color of TEXT_COLORS) {
  const cells = BACKGROUND_COLORS.map((background) => {
    const ratio = contrastRatio(parseColor(tokens[color]), parseColor(tokens[background]));
    if (ratio < 4.5) {
      problems.push(`Token pair ${color} on ${background}: ${figure(ratio)}, needs 4.5 to 1`);
    }
    return (Math.floor(ratio * 100) / 100).toFixed(2);
  });
  lines.push(`| ${color} | ${cells.join(" | ")} |`);
}

lines.push(
  "",
  "## What this check does not cover",
  "",
  "- It reads one browser (Chromium). Another browser can draw a native control, such as the",
  "  arrow of a select or a file button, in other colors.",
  "- It does not check a rule between table rows or between sections. Space separates the",
  "  same things.",
  "- It does not check the system setting for forced colors, where the system replaces the",
  "  colors of the page.",
  "",
);
writeFileSync(REPORT, lines.join("\n"));

console.log(
  `${states} states, ${textRows.length} pairs of text and background, ` +
    `${nonTextRows.length} controls and marks, ${backgrounds.size} backgrounds of a focus ring. Report: ${REPORT}`,
);
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Contrast check passed.");
