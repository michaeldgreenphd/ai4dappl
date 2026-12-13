import { expect, test, type Browser } from "@playwright/test";

/*
 * Repeated work with the keyboard: labeling without a pause between keys, and
 * the way back from a record to its place in a list on a narrow screen. Both
 * run against the seeded synthetic conversations.
 */

const run = Date.now().toString(36);

async function signIn(
  browser: Browser,
  username: string,
  role: "Admin" | "Clinician",
  viewport = { width: 1280, height: 720 },
) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("any-password");
  await page.getByRole("radio", { name: role }).check();
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(role === "Admin" ? "**/admin" : "**/review");
  return page;
}

/*
 * From the loaded page to two saved labels on turn 2: A3 with the second
 * direction and B1 with the second direction, both with severity 2. The
 * second label starts right after the Enter that sends the first.
 */
const TO_TURN_2 = ["Tab", "Enter", "Tab", "Tab", "Tab", "Tab"];
const LABEL_A3 = ["l", "ArrowDown", "ArrowDown", "Enter", "Tab", "Tab", "ArrowDown", "Tab", "ArrowDown", "Tab", "Tab", "Enter"];
const LABEL_B1 = ["l", "b", "Enter", "Tab", "Tab", "ArrowDown", "Tab", "ArrowDown", "Tab", "Tab", "Enter"];

test("two labels are saved when the keys come with no pause", async ({ browser }) => {
  const page = await signIn(browser, `e2e-keys-${run}`, "Clinician");
  await page.goto("/conversations/4");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  for (const key of TO_TURN_2) await page.keyboard.press(key);
  await expect(page.getByRole("button", { name: "Select turn 2" })).toBeFocused();

  // No wait between the keys, and none after the Enter that sends a label.
  for (const key of [...LABEL_A3, ...LABEL_B1]) await page.keyboard.press(key);

  const first = page.getByRole("note", { name: "Your A3 label for turn 2" });
  const second = page.getByRole("note", { name: "Your B1 label for turn 2" });
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect(first).toContainText("Severity 2");
  await expect(second).toContainText("Severity 2");
  await expect(page.getByText("Saved B1 on turn 2.")).toBeVisible();
  // The keyboard is on the turn again, ready for the next label.
  await expect(page.getByRole("button", { name: "Select turn 2" })).toBeFocused();

  // The backend holds both labels.
  await page.reload();
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect(page.getByRole("button", { name: /^Remove the label / })).toHaveCount(2);
});

test("a narrow list returns to the record and the position that were left", async ({ browser }) => {
  const page = await signIn(browser, `e2e-return-${run}`, "Admin", { width: 390, height: 844 });
  await page.goto("/conversations");
  // The case under test: the table is wider than the screen and has its hint.
  await expect(page.getByText(/This table is wider than the screen/)).toBeVisible();

  const link = page.locator("tbody a[id^='record-']").nth(11);
  await link.waitFor();
  const left = await link.evaluate(async (record) => {
    await document.fonts.ready;
    record.focus();
    window.scrollBy(0, record.getBoundingClientRect().top - window.innerHeight / 3);
    return { id: record.id, top: record.getBoundingClientRect().top, scrolled: window.scrollY };
  });
  expect(left.scrolled).toBeGreaterThan(0);

  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Back to the list" }).press("Enter");

  await page.waitForFunction(
    ({ id, top }) =>
      document.activeElement?.id === id &&
      Math.abs(document.activeElement.getBoundingClientRect().top - top) <= 1,
    left,
    { timeout: 10_000 },
  );
  // The position holds after the page has settled.
  await page.waitForTimeout(500);
  const now = await page.evaluate(
    (id) => document.getElementById(id)?.getBoundingClientRect().top ?? null,
    left.id,
  );
  expect(Math.abs((now ?? Infinity) - left.top)).toBeLessThanOrEqual(1);
});
