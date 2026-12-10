/*
 * Takes a screenshot of every screen of the static demo, in every state of
 * the walk in scripts/lib/demo-tour.mjs.
 *
 *   npm run build:demo
 *   node scripts/demo-screenshots.mjs [folder] [widths]
 *
 * The folder defaults to var/screenshots. The widths default to the three of
 * the design checklist and the 320px reflow width: 1440x900, 1024x768,
 * 390x844 and 320x700. Every text on the pages is synthetic.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";

import { serveDemo } from "./lib/demo-site.mjs";
import { tour } from "./lib/demo-tour.mjs";

const folder = path.resolve(process.argv[2] ?? "var/screenshots");
const sizes = (process.argv[3] ?? "1440x900,1024x768,390x844,320x700")
  .split(",")
  .map((size) => size.split("x").map(Number));

const site = await serveDemo();
const browser = await chromium.launch();
const problems = [];
let count = 0;

for (const [width, height] of sizes) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(`${width}: page error: ${error.message}`));
  mkdirSync(path.join(folder, String(width)), { recursive: true });

  const failures = await tour(
    page,
    site.url,
    async (name) => {
      await page.waitForTimeout(250);
      // A page must not scroll sideways at any of the widths.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (overflow > 0) {
        problems.push(`${width}: ${name} scrolls sideways by ${overflow}px`);
      }
      await page.screenshot({
        path: path.join(folder, String(width), `${name}.png`),
        fullPage: true,
      });
      count += 1;
    },
    { narrow: width <= 768 },
  );
  problems.push(...failures.map((failure) => `${width}: ${failure}`));
  await context.close();
}

await browser.close();
await site.close();

console.log(`${count} screenshots written to ${folder}.`);
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
