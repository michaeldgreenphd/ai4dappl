/*
 * Checks what a screenshot cannot show, on every screen of the static demo
 * and in every state of the walk in scripts/lib/demo-tour.mjs.
 *
 *   npm run build:demo
 *   npm run access
 *
 * At 1440px, at 720px (the 1440px window at 200% zoom) and at 390px it checks:
 *
 * - names: every field has a label, every button and link has a name, every
 *   table has a caption and a scope on each heading cell, every fieldset has
 *   a legend, the page has one h1 and no heading level is skipped;
 * - target sizes: no control is smaller than 24px by 24px, and a control
 *   outside a table and outside a sentence is at least 44px by 44px;
 * - keyboard: every stop of the Tab key, forward through the page and back,
 *   shows the focus ring, lies inside the window and is not covered by
 *   another element;
 * - text spacing: with the spacing of WCAG 1.4.12 no text is clipped and the
 *   page does not scroll sideways.
 *
 * Limits: the check runs in one browser (Chromium). It does not replace a
 * test with a screen reader, and it does not judge whether a name is a good
 * name.
 */
import { chromium } from "@playwright/test";

import { serveDemo } from "./lib/demo-site.mjs";
import { tour } from "./lib/demo-tour.mjs";

const SIZES = [
  [1440, 900],
  [720, 450],
  [390, 844],
];
const TEXT_SPACING =
  "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; " +
  "word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";
const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select, textarea, summary, [tabindex='0']";

/* Runs in the page: names and target sizes. */
function inspect() {
  const problems = [];
  let controls = 0;
  const shown = (element) => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return style.visibility === "visible" && box.width > 0 && box.height > 0;
  };
  const nameOf = (element) =>
    (element.getAttribute("aria-label") || element.textContent || element.name || element.tagName)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 50);

  for (const field of document.querySelectorAll("input, select, textarea")) {
    const labelled =
      field.labels?.length > 0 ||
      field.getAttribute("aria-label") ||
      field.getAttribute("aria-labelledby");
    if (shown(field) && !labelled) {
      problems.push(`names: a field has no label (${field.name || field.id || field.type})`);
    }
  }
  for (const control of document.querySelectorAll("button, a[href], summary")) {
    if (shown(control) && !(control.getAttribute("aria-label") || control.textContent).trim()) {
      problems.push(`names: a control has no name (${control.outerHTML.slice(0, 60)})`);
    }
  }
  for (const table of document.querySelectorAll("table")) {
    if (!shown(table)) {
      continue;
    }
    if (!table.caption?.textContent.trim()) {
      problems.push("names: a table has no caption");
    }
    for (const heading of table.querySelectorAll("th:not([scope])")) {
      problems.push(`names: a heading cell has no scope (${nameOf(heading)})`);
    }
  }
  for (const group of document.querySelectorAll("fieldset")) {
    if (shown(group) && !group.querySelector(":scope > legend")) {
      problems.push("names: a fieldset has no legend");
    }
  }
  for (const image of document.querySelectorAll("[role='img']")) {
    if (shown(image) && !image.getAttribute("aria-label")) {
      problems.push("names: an element with the image role has no label");
    }
  }
  const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter(shown);
  const first = headings.filter((heading) => heading.tagName === "H1").length;
  if (first !== 1) {
    problems.push(`names: the page has ${first} h1 headings`);
  }
  let last = 0;
  for (const heading of headings) {
    const level = Number(heading.tagName[1]);
    if (last > 0 && level > last + 1) {
      problems.push(`names: a heading skips from h${last} to h${level} (${nameOf(heading)})`);
    }
    last = level;
  }
  if (document.querySelector("[tabindex]:not([tabindex='0']):not([tabindex='-1'])")) {
    problems.push("names: an element changes the order of the Tab key");
  }
  if (!document.documentElement.lang || !document.title.trim()) {
    problems.push("names: the page has no language or no title");
  }

  for (const control of document.querySelectorAll(
    "a[href], button, input, select, textarea, summary",
  )) {
    if (!shown(control) || control.closest(".visually-hidden")) {
      continue;
    }
    controls += 1;
    // The label of a radio button or a checkbox is its target.
    const choice = control.matches("input[type='radio'], input[type='checkbox']");
    const box = (choice ? (control.closest("label") ?? control) : control).getBoundingClientRect();
    const width = Math.round(box.width);
    const height = Math.round(box.height);
    // A link inside a sentence is exempt (WCAG 2.5.8).
    const block = control.closest("p, li, td, th, dd, caption, div");
    const inSentence =
      control.matches("a, button") &&
      getComputedStyle(control).display === "inline" &&
      block !== null &&
      block.textContent.replace(/\s+/g, " ").trim().length > control.textContent.trim().length + 8;
    if (inSentence) {
      continue;
    }
    const least = control.closest("table") ? 24 : 44;
    if (width < least || height < least) {
      problems.push(
        `target: ${control.tagName.toLowerCase()} "${nameOf(control)}" is ${width}px by ` +
          `${height}px, under ${least}px`,
      );
    }
  }
  return { problems, controls };
}

/* Runs in the page: text that is cut off, and a page that scrolls sideways. */
function clipping() {
  const problems = [];
  const root = document.documentElement;
  if (root.scrollWidth - root.clientWidth > 1) {
    problems.push(`the page scrolls sideways by ${root.scrollWidth - root.clientWidth}px`);
  }
  for (const node of document.querySelectorAll("body *")) {
    if (node.closest(".visually-hidden") || node.matches("input, textarea, select")) {
      continue;
    }
    const style = getComputedStyle(node);
    const cutAcross =
      /hidden|clip/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1;
    const cutDown =
      /hidden|clip/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1;
    if (cutAcross || cutDown) {
      problems.push(`text is cut off in "${node.textContent.trim().slice(0, 40)}"`);
    }
  }
  return problems;
}

/* Runs in the page: where the focus is, and whether a person can see it. */
function focusState() {
  const element = document.activeElement;
  if (!element || element === document.body) {
    return null;
  }
  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const x = Math.min(Math.max(box.left + box.width / 2, 0), window.innerWidth - 1);
  const y = Math.min(Math.max(box.top + box.height / 2, 0), window.innerHeight - 1);
  const top = document.elementFromPoint(x, y);
  const own =
    top !== null &&
    (top === element ||
      element.contains(top) ||
      top.contains(element) ||
      [...(element.labels ?? [])].some((label) => label.contains(top)));
  return {
    name: (element.getAttribute("aria-label") || element.textContent || element.tagName)
      .trim()
      .slice(0, 40),
    ring: Number.parseFloat(style.outlineWidth) >= 2 && style.outlineStyle !== "none",
    inside: box.height > window.innerHeight || (box.top >= 0 && box.bottom <= window.innerHeight),
    covered: !own,
  };
}

const site = await serveDemo();
const browser = await chromium.launch();
const found = new Map();
const note = (problem, where) => found.set(problem, [...(found.get(problem) ?? []), where]);
const totals = { states: 0, controls: 0, stops: 0 };

for (const [width, height] of SIZES) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const failures = await tour(
    page,
    site.url,
    async (name) => {
      const where = `${name} at ${width}px`;
      totals.states += 1;
      const result = await page.evaluate(inspect);
      totals.controls += result.controls;
      result.problems.forEach((problem) => note(problem, where));

      const spacing = await page.addStyleTag({ content: TEXT_SPACING });
      await page.waitForTimeout(250); // A scroll area needs a moment to react to the new width.
      (await page.evaluate(clipping)).forEach((problem) => note(`text spacing: ${problem}`, where));
      await spacing.evaluate((node) => node.remove());

      // Walk through the page with the Tab key, unless the walk left the
      // focus on an element of this state on purpose.
      if (await page.evaluate(() => document.activeElement !== document.body)) {
        return;
      }
      const stops = await page.locator(FOCUSABLE).count();
      await page.evaluate(() => window.scrollTo(0, 0));
      // Forward to the last stop, then back to the first one. On the way
      // back the browser brings a control into view at the top edge of the
      // window, where column headings that stay in view could cover it.
      let forward = 0;
      for (const key of ["Tab", "Shift+Tab"]) {
        const presses = key === "Tab" ? Math.min(stops + 2, 150) : forward - 1;
        for (let index = 0; index < presses; index += 1) {
          await page.keyboard.press(key);
          const state = await page.evaluate(focusState);
          if (state === null) {
            break;
          }
          totals.stops += 1;
          forward += key === "Tab" ? 1 : 0;
          const way = key === "Tab" ? "" : " on the way back";
          if (!state.ring) {
            note(`keyboard: no focus ring on "${state.name}"`, where);
          }
          if (!state.inside) {
            note(
              `keyboard: "${state.name}" has the focus${way} but lies partly outside the window`,
              where,
            );
          } else if (state.covered) {
            note(
              `keyboard: "${state.name}" has the focus${way} but another element covers it`,
              where,
            );
          }
        }
      }
      await page.evaluate(() => {
        document.activeElement?.blur();
        window.scrollTo(0, 0);
      });
    },
    { narrow: width <= 768 },
  );
  failures.forEach((failure) => note(`The walk stopped: ${failure}`, `${width}px`));
  await context.close();
}
await browser.close();
await site.close();

console.log(
  `${totals.states} states at ${SIZES.length} widths, ${totals.controls} controls measured, ` +
    `${totals.stops} stops of the Tab key.`,
);
if (found.size > 0) {
  for (const [problem, places] of found) {
    const more = places.length > 3 ? ` and ${places.length - 3} more` : "";
    console.error(`${problem} [${places.slice(0, 3).join("; ")}${more}]`);
  }
  process.exit(1);
}
console.log("Access check passed.");
