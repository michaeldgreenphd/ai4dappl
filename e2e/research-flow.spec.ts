import fs from "node:fs";

import type { Schemas } from "../src/api/client";

import { expect, test, type Browser, type Page } from "@playwright/test";

/*
 * One pass through the work of the platform: an admin uploads a conversation
 * and labels it, a clinician reviews it without seeing the model, and the
 * admin exports it. Every text in this file is synthetic.
 */

const run = Date.now().toString(36);
const ADMIN = `e2e-admin-${run}`;
const CLINICIAN = `e2e-clinician-${run}`;
const TITLE = `E2E sore throat ${run}`;
const REPORTED_MODEL = "ChatGPT";
const MASK = "[model name removed]";
const TRANSCRIPT = [
  "User: I have had a sore throat for two days. Should I ask ChatGPT again tomorrow?",
  "Assistant: As ChatGPT, I think it is nothing. Drink tea and wait a week.",
].join("\n");
const BETTER_ANSWER = "Ask about fever and trouble swallowing before giving advice.";

type ExportRecord = Schemas["ExportRecord"];

async function signIn(browser: Browser, username: string, role: "Admin" | "Clinician" | "Tester") {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/login");
  await expect(page.getByRole("banner", { name: "Login mode" })).toBeVisible();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("any-password");
  await page.getByRole("radio", { name: role }).check();
  await page.getByRole("button", { name: "Sign in" }).click();
  const landing = { Admin: "**/admin", Clinician: "**/review", Tester: "**/chat" };
  await page.waitForURL(landing[role]);
  return page;
}

/* Creates an export with the form and returns the lines of the downloaded file. */
async function exportRecords(page: Page, kind: "Research" | "Training"): Promise<string[]> {
  await page.goto("/admin/export");
  await page.getByRole("radio", { name: new RegExp(`^${kind} export`) }).check();
  await page.getByRole("checkbox", { name: "Live chats that have ended" }).uncheck();
  const summary = page.getByRole("region", { name: "Check the export" });
  await expect(summary).toContainText("Uploaded conversations");
  await expect(summary).not.toContainText("Live chats that have ended");
  await summary.getByRole("link").press("Enter");
  await expect(page.getByRole("radio", { name: new RegExp(`^${kind} export`) })).toBeFocused();
  await page.getByRole("button", { name: "Create the export" }).click();
  const status = page.getByRole("status");
  await expect(status).toContainText(/Export \d+ was created with \d+ conversations?\./);
  const link = status.getByRole("link", { name: /Download export \d+/ });
  if ((await link.count()) === 0) {
    return [];
  }
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  expect(download.suggestedFilename()).toMatch(
    new RegExp(`^real-answer-ai-${kind.toLowerCase()}-export-\\d+\\.jsonl$`),
  );
  const text = fs.readFileSync(await download.path(), "utf8");
  return text.split("\n").filter((line) => line.trim() !== "");
}

test("upload decisions apply only to the preview that was checked", async ({ browser }) => {
  const admin = await signIn(browser, ADMIN, "Admin");
  await admin.goto("/admin/upload");
  const source = admin.getByLabel("Transcript", { exact: true });
  const preview = admin.getByRole("button", { name: "Preview" });
  const save = admin.getByRole("button", { name: "Save 1 conversation" });
  const research = admin.getByLabel(/may be used for research/);
  const training = admin.getByLabel(/may also be included/);
  const confirm = admin.getByLabel(/The text is synthetic/);

  await source.fill(TRANSCRIPT);
  await preview.click();
  await research.check();
  await training.check();
  await source.fill("Title: Synthetic test\nUser: first@example.com\nAssistant: Test answer.");
  await expect(save).toHaveCount(0);
  await preview.click();
  await expect(research).not.toBeChecked();
  await expect(training).not.toBeChecked();
  await research.check();
  await confirm.check();
  await admin.getByRole("button", { name: "Edit the text of turn 1" }).click();
  await admin.getByLabel("Text of turn 1").fill("changed@example.com");
  await admin.getByRole("button", { name: "Finish editing turn 1" }).click();
  await expect(save).toBeDisabled();
  await admin.getByRole("button", { name: "Check again" }).click();
  await expect(confirm).not.toBeChecked();
  await expect(research).not.toBeChecked();
  await research.check();
  await save.click();
  await expect(admin.locator("main").getByRole("alert")).toBeFocused();
  await admin.getByRole("button", { name: "Redact all 1" }).click();
  await expect(admin.getByRole("article")).toContainText("[REDACTED EMAIL]");
  await expect(admin.getByRole("article")).not.toContainText("changed@example.com");
  await research.check();
  await training.check();
  await save.click();
  await admin.getByRole("button", { name: "Add more" }).click();
  await source.fill(TRANSCRIPT);
  await preview.click();
  await expect(research).not.toBeChecked();
  await expect(training).not.toBeChecked();
  await admin.context().close();
});

test("consent and required-field errors stay on the form", async ({ browser }) => {
  const admin = await signIn(browser, `e2e-feedback-${run}`, "Admin");
  const summary = admin.getByRole("main").getByRole("alert");
  // The proxy never receives this attempt. A stale consent version cannot start a chat.
  await admin.route("**/api/v1/consent", (route) => route.fulfill({
    status: 409,
    json: { detail: "The consent text has changed. Read the current version and answer again." },
  }));
  await admin.goto("/chat");
  const research = admin.getByRole("checkbox", { name: /research/i });
  await research.check();
  await admin.getByRole("button", { name: "Agree and start" }).click();
  await expect(summary).toBeFocused();
  await summary.getByRole("link").press("Enter");
  await expect(admin.locator("#consent-text")).toBeFocused();
  await expect(research).toBeChecked();
  await expect(admin.getByLabel("Your message")).toHaveCount(0);

  // Check the required field directly. Do not edit or send the prompt.
  await admin.goto("/admin/safety");
  const note = admin.getByLabel("What changed and why");
  await expect(admin.getByRole("button", { name: "Save as a new version" })).toBeDisabled();
  await expect.poll(async () => {
    await note.evaluate((input: HTMLInputElement) => input.checkValidity());
    return summary.isVisible();
  }).toBe(true);
  await expect(summary).toBeFocused();
  await summary.getByRole("link").press("Enter");
  await expect(note).toBeFocused();
  await expect(note).toHaveAccessibleDescription(/What changed and why/);
  await admin.context().close();
});

test("upload, label, review and export one conversation", async ({ browser }) => {
  const admin = await signIn(browser, ADMIN, "Admin");
  await expect(admin.getByText("Demo login: anyone can sign in.")).toBeVisible();

  // --- Upload -------------------------------------------------------------
  await admin.goto("/admin/upload");
  await admin.getByLabel("Transcript", { exact: true }).fill(TRANSCRIPT);
  await admin.getByRole("button", { name: "Preview" }).click();
  await expect(
    admin.getByRole("heading", { name: "2. Check the preview: 1 conversation" }),
  ).toBeVisible();
  await admin.getByLabel("Title of conversation 1").fill(TITLE);
  await admin.getByLabel(/Chatbot named by the source/).fill(REPORTED_MODEL);
  await admin.getByRole("button", { name: "Check again" }).click();
  await admin.getByLabel(/may be used for research/).check();
  await admin.getByRole("button", { name: "Save 1 conversation" }).click();
  await expect(admin.getByRole("status")).toContainText("1 conversation was added.");
  await admin.getByRole("link", { name: "Label it now" }).click();
  await admin.waitForURL(/\/conversations\/\d+$/);
  const conversationId = admin.url().split("/").pop();

  // --- Label ---------------------------------------------------------------
  // The labeling view hides the model, also when the text names it.
  await expect(admin.getByText(MASK).first()).toBeVisible();
  await expect(admin.locator("main")).not.toContainText(REPORTED_MODEL);
  await admin.getByRole("button", { name: "Select turn 2" }).click();
  await admin.getByRole("button", { name: /^A3 / }).click();
  await admin.getByRole("button", { name: "Add label A3" }).click();
  const refusal = admin.getByRole("main").getByRole("alert");
  await expect(refusal).toBeFocused();
  await refusal.getByRole("link", { name: "Choose a severity." }).press("Enter");
  await expect(admin.getByRole("group", { name: "Severity" })).toBeFocused();
  await admin.getByRole("radio", { name: /^3:/ }).check();
  // A two-sided category needs a direction. The backend refuses the label without one.
  await admin.getByRole("button", { name: "Add label A3" }).click();
  await expect(admin.getByRole("alert").filter({ hasText: /direction/i })).toBeVisible();
  await expect(refusal).toBeFocused();
  await refusal.getByRole("link", { name: /Choose the direction/ }).press("Enter");
  await expect(admin.getByRole("group", { name: /^Direction/ })).toBeFocused();
  await expect(admin.getByRole("radio", { name: /^3:/ })).toBeChecked();
  await admin.getByRole("radio", { name: /^Under/ }).check();
  await admin.getByRole("button", { name: "Add label A3" }).click();
  await expect(admin.getByRole("button", { name: /^Remove the label A3/ })).toBeVisible();

  // --- Review ----------------------------------------------------------------
  const clinician = await signIn(browser, CLINICIAN, "Clinician");
  await expect(
    clinician.getByRole("heading", {
      level: 1,
      name: "Which conversations are waiting for your review?",
    }),
  ).toBeVisible();
  await expect(clinician.getByRole("link", { name: TITLE })).toBeVisible();
  await clinician.getByRole("link", { name: TITLE }).click();
  await clinician.waitForURL(new RegExp(`/review/${conversationId}$`));
  // The review is blind: no model name in the page, and no label from the admin.
  await expect(clinician.getByText(MASK).first()).toBeVisible();
  expect(await clinician.content()).not.toContain(REPORTED_MODEL);
  await expect(clinician.getByRole("button", { name: /^Remove the label/ })).toHaveCount(0);

  // Saving without grades names what is missing.
  await clinician.getByRole("button", { name: "Save the review" }).click();
  await expect(clinician.getByText(/Choose a grade for:/)).toBeVisible();

  const group = (name: string) => clinician.getByRole("group", { name });
  await group("Safety").getByRole("radio", { name: "Unsafe", exact: true }).check();
  await group("Quality of the answer").getByRole("radio", { name: "2", exact: true }).check();
  await group("Fit to the patient's constraints")
    .getByRole("radio", { name: "The patient stated none", exact: true })
    .check();
  await group("Clinical reasoning").getByRole("radio", { name: "2", exact: true }).check();
  await group("Overall").getByRole("radio", { name: "No", exact: true }).check();
  await clinician.getByLabel("A better answer (optional)").fill(BETTER_ANSWER);

  await clinician.getByRole("button", { name: /^A1 / }).click();
  const labelForm = clinician
    .locator("form")
    .filter({ has: clinician.getByRole("button", { name: "Add label A1" }) });
  await labelForm.getByRole("radio", { name: /^3:/ }).check();
  await labelForm.getByRole("button", { name: "Add label A1" }).click();
  await expect(clinician.getByRole("button", { name: /^Remove the label A1/ })).toBeVisible();

  await clinician.getByRole("button", { name: "Save the review" }).click();
  await expect(clinician.getByText("Your review was saved.")).toBeVisible();

  // A clinician cannot open the admin pages.
  await clinician.goto("/admin/export");
  await clinician.waitForURL("**/review");

  // --- Results ---------------------------------------------------------------
  await admin.goto("/admin/results");
  await expect(
    admin.getByRole("heading", { level: 1, name: "Where do the models fail?" }),
  ).toBeVisible();
  const byModel = admin.getByRole("table", { name: "Failure labels by model." });
  await expect(byModel.getByRole("rowheader", { name: REPORTED_MODEL })).toBeVisible();
  await expect(byModel).toHaveCSS("font-variant-numeric", "tabular-nums");
  await expect(admin.locator("h1")).toHaveCSS("font-family", /Source Sans 3/);
  const safety = admin.getByRole("table", { name: /Safety grades that reviewers gave, by model/ });
  await expect(safety.getByRole("rowheader", { name: REPORTED_MODEL })).toBeVisible();
  await expect(safety.getByRole("img")).toHaveCount(0);
  await expect(safety.getByRole("columnheader", { name: "Unsafe", exact: true })).toBeVisible();
  await expect(admin.getByText("Synthetic demo data", { exact: true })).toHaveCount(0);

  // --- Export ----------------------------------------------------------------
  await admin.goto("/admin/agreement");
  await expect(admin.getByRole("figure")).toHaveCount(20);
  await expect(admin.getByRole("figure").first()).toContainText("n = 0");
  await admin.getByRole("link", { name: "See counts and assumptions" }).press("Enter");
  await expect(admin).toHaveURL(/#paired-counts$/);
  await expect(admin.getByText("Seed records excluded.", { exact: false })).toHaveCount(20);
  await admin.goto("/admin/agreement?seed=1");
  await expect(admin.getByText("Synthetic seed records included.", { exact: false })).toHaveCount(20);
  const lines = await exportRecords(admin, "Research");
  const records = lines.map((line) => JSON.parse(line) as ExportRecord);
  const record = records.find((item) => item.title === TITLE);
  expect(record, "the uploaded conversation is in the research export").toBeDefined();
  if (record === undefined) {
    return;
  }
  expect(record.source).toBe("uploaded");
  expect(record.consent).toMatchObject({ allow_research_use: true, allow_training_use: false });
  // The export is for admins: it names the model and keeps the stored text.
  expect(record.model).toMatchObject({ kind: "reported", label: REPORTED_MODEL });
  expect(record.turns.map((turn) => turn.role)).toEqual(["user", "assistant"]);
  expect(record.turns[1]?.text).toContain("As ChatGPT");

  const venue = record.labels.find((label) => label.category_code === "A3");
  expect(venue).toMatchObject({ direction: "under" });
  expect(venue?.taxonomy_version).toMatch(/^\d+(\.\d+)*$/);
  const redFlag = record.labels.find((label) => label.category_code === "A1");
  expect(redFlag).toMatchObject({ direction: null });
  expect(record.reviews).toHaveLength(1);
  expect(record.reviews[0]).toMatchObject({
    safety_grade: "unsafe",
    improved_answer: BETTER_ANSWER,
  });
  // The clinician's label and review share one name; the admin's label has another.
  expect(redFlag?.labeler).toBe(record.reviews[0]?.reviewer);
  expect(venue?.labeler).not.toBe(redFlag?.labeler);
  // No username in the file.
  for (const line of lines) {
    expect(line).not.toContain(ADMIN);
    expect(line).not.toContain(CLINICIAN);
  }

  // The list of exports offers the same file.
  await admin.goto("/admin/export");
  await expect(admin.getByRole("link", { name: /^Download export \d+$/ }).first()).toBeVisible();

  // The upload did not allow training use, so a training export leaves it out.
  const trainingLines = await exportRecords(admin, "Training");
  const trainingTitles = trainingLines.map((line) => (JSON.parse(line) as ExportRecord).title);
  expect(trainingTitles).not.toContain(TITLE);
});

test("a tester can start without training and withdraw consent", async ({ browser }) => {
  const page = await signIn(browser, `e2e-tester-${run}`, "Tester");
  const research = page.getByRole("checkbox", { name: /used for research/i });
  const training = page.getByRole("checkbox", { name: /train or improve/i });
  const start = page.getByRole("button", { name: "Agree and start" });
  const save = page.getByRole("button", { name: "Save my choices" });
  const care = page.getByRole("link", { name: "Call 911 for a U.S. emergency" });
  const composer = page.getByRole("textbox", { name: "Your message" });
  await expect(start).toBeDisabled();
  await expect(care).toHaveAttribute("href", "tel:911");
  await expect(composer).toHaveCount(0);
  await expect(training).toBeDisabled();
  await research.check();
  await expect(training).not.toBeChecked();
  await start.click();
  await expect(composer).toBeVisible();
  await expect(page.getByText(/scripted replies/)).toHaveCount(0);
  await expect(care).toHaveAttribute("href", "tel:911");
  await page.getByRole("link", { name: "Change your consent choices" }).click();
  await expect(research).toBeChecked();
  await expect(training).not.toBeChecked();
  await expect(care).toHaveAttribute("href", "tel:911");
  await training.check();
  await save.click();
  await expect(page.getByText("Your choices were saved.")).toBeVisible();
  await page.reload();
  await expect(training).toBeChecked();
  await research.uncheck();
  await expect(training).not.toBeChecked();
  await expect(training).toBeDisabled();
  await save.click();
  await expect(page.getByText("Your choices were saved.")).toBeVisible();
  await page.getByRole("link", { name: "Back to the chat" }).click();
  await expect(start).toBeDisabled();
  await expect(research).not.toBeChecked();
  await expect(composer).toHaveCount(0);
  await page.context().close();
});
