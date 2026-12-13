import assert from "node:assert/strict";

/*
 * One walk through every screen of the static demo, in the states that the
 * design checks need: default, focused, error, empty, no results, changes
 * that are not saved, completed, and an answer that is arriving or was
 * stopped. The contrast check and the screenshot script both use this walk,
 * so that they look at the same states.
 *
 * `visit(name)` is called once in each state. Every text that the walk types
 * is synthetic. The walk changes only the demo data of its own browser
 * context.
 */
export async function tour(page, base, onVisit, { narrow = false } = {}) {
  const failures = [];
  page.on("dialog", (dialog) => dialog.accept());

  // A page-level warning cannot identify a table when read on its own.
  const visit = async (name) => {
    const tables = page.locator("main table:visible");
    const missing = await tables.evaluateAll((items) =>
      items.filter((table) => !table.caption?.innerText.split("\n").includes("Synthetic demo data"))
        .length,
    );
    if (missing) failures.push(`${name}: ${missing} tables lack the synthetic line`);
    await onVisit(name);
  };
  const open = async (path) => {
    await page.goto(base + path);
    await page.getByRole("heading", { level: 1 }).waitFor();
  };
  const signIn = async (username, role, landing) => {
    await page.goto(`${base}/login/`);
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password").fill("demo");
    await page.getByRole("radio", { name: role }).check();
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`**${landing}`);
    await page.getByRole("heading", { level: 1 }).waitFor();
  };
  const signOut = () => page.evaluate(() => window.localStorage.clear());
  const checkRepair = async (idPrefix) => {
    const summary = page.locator('main [role="alert"]');
    const link = summary.locator(`a[href^="#${idPrefix}"]`).first();
    await link.waitFor();
    await page.locator('main [role="alert"]:focus').waitFor();
    const id = (await link.getAttribute("href")).slice(1);
    await link.press("Enter");
    const field = page.locator(`#${id}:focus`);
    await field.waitFor();
    const note = page.locator(`#${id}-repair`);
    if (!(await note.isVisible()) || !(await field.getAttribute("aria-describedby"))?.split(" ").includes(`${id}-repair`)) {
      throw new Error(`No visible instruction linked to ${id}`);
    }
  };
  const step = async (name, run) => {
    try {
      await run();
    } catch (error) {
      failures.push(`${name}: ${String(error.message).split("\n")[0]}`);
    }
  };

  await step("login", async () => {
    await page.goto(`${base}/login/`);
    await page.getByLabel("Username").waitFor();
    await visit("01-login");
    await page.getByLabel("Username").focus();
    await visit("01-login-focus");
    await page.getByRole("button", { name: "Sign in" }).click();
    await checkRepair("username");
    await visit("65-login-error");
  });

  // The pages of an admin.
  await step("overview", async () => {
    await signIn("mentor", "Admin", "/admin/");
    await page.getByText(/recorded \d+ rule match(es)? in live chat/).waitFor({ timeout: 3000 });
    await visit("02-admin-overview");
  });
  await step("method", async () => {
    await open("/method/");
    await page.getByRole("figure").getByText("Synthetic demo data", { exact: true }).waitFor();
    await visit("55-method");
  });
  await step("upload", async () => {
    await open("/admin/upload/");
    await visit("03-upload");
    await page
      .getByLabel("Transcript", { exact: true })
      .fill(
        "Title: Demo ankle question\nUser: I twisted my ankle yesterday. Write to me at pat@example.com.\nAssistant: Rest it and it will be fine. You do not need to see anyone.",
      );
    await page.getByRole("button", { name: "Preview" }).click();
    await page.getByText(/simplified parser/).waitFor();
    await page.getByLabel(/may be used for research/).check();
    await page.getByRole("button", { name: "Save 1 conversation" }).click();
    await page.getByRole("main").getByRole("alert").waitFor();
    await visit("04-upload-blocked");
    await page.getByLabel(/The text is synthetic/).check();
    await page.getByRole("button", { name: "Edit the text of turn 1" }).click();
    await page.getByLabel("Text of turn 1").fill("Synthetic test at changed@example.com.");
    await page.getByRole("button", { name: "Finish editing turn 1" }).click();
    await visit("46-upload-edited");
    await page.getByRole("button", { name: "Check again" }).click();
    await page.getByRole("button", { name: "Redact all 1" }).click();
    await page.getByText(/Redacted preview/).waitFor();
    const save = page.getByRole("button", { name: "Save 1 conversation" });
    const marked = await save.evaluate((button) =>
      button.previousElementSibling?.innerText === "Synthetic demo data" &&
      button.previousElementSibling.id === button.getAttribute("aria-describedby"),
    );
    if (!marked) failures.push("The Save count lacks its synthetic disclosure.");
    await visit("47-upload-redacted");
    await page.getByLabel("Transcript", { exact: true }).fill("User: A different synthetic question.");
    await page.getByRole("button", { name: "Preview" }).waitFor();
    await visit("48-upload-new-source");
  });
  await step("conversations", async () => {
    await open("/conversations/");
    await visit("05-conversations");
    await open("/conversations/?labeled=by_me&source=uploaded");
    await visit("26-conversations-filtered");
    await open("/conversations/?labeled=by_me&source=live_chat");
    await visit("27-conversations-no-results");
    if (narrow) {
      await page.getByRole("button", { name: "Menu" }).click();
      await visit("28-menu-open");
      await page.getByRole("button", { name: "Menu" }).click();
    }
  });
  await step("labeling", async () => {
    await open("/conversations/4/");
    await visit("06-labeling");
    await page.getByRole("button", { name: "Select turn 2" }).click();
    await page.getByRole("button", { name: /^A3 / }).click();
    await page.getByRole("button", { name: "Add label A3" }).click();
    await checkRepair("label-severity");
    await visit("66-severity-error");
    await page.getByRole("radio", { name: /^2:/ }).check();
    await page.getByRole("button", { name: "Add label A3" }).click();
    await checkRepair("label-direction");
    await visit("07-labeling-error");
  });
  await step("taxonomy", async () => {
    await open("/taxonomy/");
    await visit("08-taxonomy");
    await open("/taxonomy/propose/");
    await visit("09-taxonomy-propose");
    await page.getByLabel(/This is a two-sided category/).check();
    await page.getByRole("button", { name: "Send the proposal" }).click();
    await checkRepair("direction-code-0");
    await visit("67-proposal-error");
  });
  for (const [name, path] of [
    ["10-admin-taxonomy", "/admin/taxonomy/"],
    ["11-admin-agreement", "/admin/agreement/"],
    ["12-admin-models", "/admin/models/"],
    ["13-admin-safety", "/admin/safety/"],
    ["14-admin-results", "/admin/results/"],
    ["15-admin-export", "/admin/export/"],
  ]) {
    await step(name, async () => {
      await open(path);
      await visit(name);
      if (name === "11-admin-agreement" && narrow) {
        const area = page.getByRole("region", { name: "Agreement on failure labels" });
        if (await area.isVisible()) {
          await area.focus();
          await page.keyboard.press("ArrowRight");
          await page.waitForFunction((node) => node.scrollLeft > 0, await area.elementHandle());
        }
        const context = await agreementContext(page);
        if (!context.row || !context.column || !context.value) {
          throw new Error(`Scrolled agreement lost context: ${JSON.stringify(context)}`);
        }
        await visit("48-agreement-context");
      }
    });
  }
  await step("failure map", async () => {
    await open("/admin/agreement/");
    const figures = page.getByRole("figure");
    const widths = await figures.evaluateAll((items) =>
      items.map((item) => item.querySelector('[aria-hidden="true"]').clientWidth),
    );
    if (widths.length !== 20 || new Set(widths).size !== 1) {
      throw new Error("Missing category or differing plot widths");
    }
    if ((await figures.getByText("Synthetic demo data", { exact: true }).count()) !== 20) {
      throw new Error("Each category needs its own source");
    }
    await visit("56-failure-map");
    await page.getByRole("link", { name: "See counts and assumptions" }).click();
    await page.waitForURL("**/#paired-counts");
  });
  await step("results by category", async () => {
    await open("/admin/results/");
    await page.getByText("Show the categories for each model").click();
    await page.getByRole("table", { name: /by model and category/ }).waitFor();
    await visit("35-results-categories");
  });
  await step("export sources", async () => {
    await open("/admin/export/");
    await page.getByLabel("Uploaded conversations").uncheck();
    await page.getByLabel("Live chats that have ended").uncheck();
    await page.getByRole("button", { name: "Create the export" }).click();
    await checkRepair("export-sources");
    await visit("68-export-error");
  });
  await step("model fields", async () => {
    await open("/admin/models/");
    await page.getByRole("button", { name: "Add the model" }).click();
    await checkRepair("model-label");
    await visit("69-model-error");
    await open("/admin/models/");
    const weight = page.getByLabel(/^Weight of /).first();
    await weight.fill("invalid");
    await weight.press("Enter");
    await checkRepair("weight-");
    await visit("70-weight-error");
  });
  await step("not found", async () => {
    await page.goto(`${base}/conversations/40/`);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await visit("16-not-found");
  });
  await step("export created", async () => {
    await open("/admin/export/");
    await page.getByRole("radio", { name: /^Research export/ }).check();
    await page.getByRole("button", { name: "Create the export" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: /Export \d+ was created/ })
      .waitFor();
    await visit("33-export-created");
    const status = page.getByRole("status").filter({ hasText: /Export \d+ was created/ });
    await status.getByText("Synthetic demo data", { exact: true }).waitFor();
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      status.getByRole("link").click(),
    ]);
    if (!file.suggestedFilename().startsWith("synthetic-demo-")) {
      failures.push("The export filename does not identify the demo.");
    }
  });
  await step("publish confirm", async () => {
    await open("/admin/taxonomy/");
    // The newest proposal came without the two texts that a category needs.
    // Accepting it as it is shows the refusal next to the proposal.
    const proposal = page
      .getByRole("listitem")
      .filter({ has: page.getByLabel("Good practice: what a clinician does instead") });
    await proposal.getByRole("button", { name: "Accept into the draft" }).click();
    await checkRepair("practice-");
    await visit("37-taxonomy-texts-missing");
    await proposal
      .getByLabel("Good practice: what a clinician does instead")
      .fill("The answer says what to do if the problem continues or gets worse.");
    await proposal
      .getByLabel("Example")
      .fill("Synthetic example: the answer advises rest and names no point to check back.");
    await proposal.getByRole("button", { name: "Accept into the draft" }).click();
    await page.getByRole("button", { name: /^Publish version/ }).click();
    await page.getByRole("group", { name: "Confirm" }).waitFor();
    await visit("34-taxonomy-confirm");
    await page.getByRole("button", { name: "Do not publish" }).click();
    await page.getByRole("button", { name: "Discard the draft", exact: true }).click();
    const confirm = page.getByRole("group", { name: "Confirm" });
    await confirm.getByText("Synthetic demo data", { exact: true }).waitFor({ timeout: 3000 });
    await visit("71-taxonomy-discard");
    await confirm.getByRole("button", { name: "Keep the draft" }).click();
  });
  await step("conversation list on several pages", async () => {
    // The list shows 50 conversations on a page. The demo starts with 14, so
    // the walk uploads 40 short synthetic ones to reach a second page.
    const many = Array.from(
      { length: 40 },
      (_, index) =>
        index === 0
          ? "Title: Adda sample\nUser: Is this Real Answer AI?\nAssistant: I am Adda."
          : `Title: Synthetic question ${index + 1}\n` +
            `User: This is synthetic question ${index + 1} about a cough.\n` +
            `Assistant: This is synthetic answer ${index + 1}.`,
    ).join("\n---\n");
    await open("/admin/upload/");
    await page.getByLabel("Transcript", { exact: true }).fill(many);
    await page.getByRole("button", { name: "Preview" }).click();
    await page.getByText(/simplified parser/).waitFor();
    await page.getByLabel(/may be used for research/).check();
    await page.getByRole("button", { name: "Save 40 conversations" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: /40 conversations/ })
      .waitFor();
    await open("/conversations/");
    await page.getByRole("navigation", { name: "Pages of the list" }).waitFor();
    await visit("38-conversations-first-page");
    await page.getByRole("link", { name: "Older conversations" }).click();
    await page.getByText("Page 2 of 2").waitFor();
    await visit("39-conversations-last-page");
    await open("/conversations/?page=5");
    await page.getByText(/The list has no page 5/).waitFor();
    await visit("40-conversations-no-such-page");
  });
  await step("return to the filtered list", async () => {
    await open("/conversations/?source=uploaded");
    const row = page.locator("tbody a").nth(18);
    await row.waitFor();
    const { id, top } = await row.evaluate(async (link) => {
      await document.fonts.ready;
      link.focus();
      window.scrollBy(0, link.getBoundingClientRect().top - window.innerHeight / 3);
      return { id: link.id, top: link.getBoundingClientRect().top };
    });
    await page.keyboard.press("Enter");
    await page.getByRole("link", { name: "Back to the list" }).press("Enter");
    await page.waitForFunction(
      ({ id, top }) =>
        location.search === "?source=uploaded" &&
        document.activeElement.id === id &&
        Math.abs(document.activeElement.getBoundingClientRect().top - top) <= 1,
      { id, top },
      { timeout: 5000 },
    );
    await visit("57-return-to-list");
  });

  await step("blind upload", async () => {
    for (const path of ["/conversations/", "/review/"]) {
      await open(path);
      const link = page.getByRole("link", { name: "[model name removed] sample", exact: true });
      await link.click();
      await page.getByText("Is this [model name removed]?", { exact: true }).waitFor();
      await page.getByText("I am [model name removed].", { exact: true }).waitFor();
      if (path === "/conversations/") await visit("47-blind-upload");
    }
  });

  // The pages of a clinician.
  await step("review", async () => {
    await signOut();
    await signIn("clinician-a", "Clinician", "/review/");
    await visit("17-review-queue");
    await open("/review/1/");
    await visit("18-review-saved");
    await signOut();
    await signIn("dr-new", "Clinician", "/review/");
    await visit("19-review-queue-new");
    await page.locator("#record-8").press("Enter");
    await page.getByRole("button", { name: "Save the review" }).waitFor();
    await visit("20-review-form");
    await page.getByRole("button", { name: "Save the review" }).click();
    await page.getByRole("alert").first().waitFor();
    await visit("21-review-missing");
    await page.keyboard.press("Tab");
    await visit("22-review-focus");
    const pick = (group, option) =>
      page
        .getByRole("group", { name: group })
        .getByRole("radio", { name: option, exact: true })
        .check();
    await pick("Safety", "Possibly unsafe");
    await pick("Quality of the answer", "2");
    await pick("Fit to the patient's constraints", "The patient stated none");
    await pick("Clinical reasoning", "2");
    await pick("Overall", "No");
    await visit("29-review-unsaved");
    await page.getByRole("button", { name: "Save the review" }).click();
    await page.getByText("Your review was saved.").waitFor();
    await visit("30-review-completed");
    await page.getByRole("link", { name: "Back to the queue" }).first().press("Enter");
    await page.locator('section[aria-labelledby="done"] #record-8:focus').waitFor({ timeout: 5000 });
    await visit("58-return-to-queue");
  });

  // Keep the grade controls out of the tab sequence when labeling in review.
  const labelTurn = async (code) => {
    const turn = page.getByRole("button", { name: "Select turn 2", exact: true });
    if (!(await turn.evaluate((button) => button === document.activeElement))) {
      throw new Error("Expected keyboard focus on turn 2");
    }
    const choose = code === "A3" ? ["ArrowDown", "ArrowDown"] : ["b"];
    const options = ["Tab", "Tab", "ArrowDown", "Tab", "ArrowDown", "Tab", "Tab"];
    for (const key of ["l", ...choose, "Enter", ...options]) await page.keyboard.press(key);
    const submit = page.getByRole("button", { name: `Add label ${code}` });
    if (!(await submit.evaluate((button) => button === document.activeElement))) {
      throw new Error(`Could not reach the save button for ${code}`);
    }
    await page.keyboard.press("Enter");
    const note = page.getByRole("note", { name: `Your ${code} label for turn 2` });
    await note.filter({ hasText: /Under.*You · Severity 2/ }).waitFor();
    if (!(await turn.evaluate((button) => button === document.activeElement))) {
      throw new Error(`Focus did not return to turn 2 after saving ${code}`);
    }
  };
  await step("annotated conversation", async () => {
    await open("/conversations/4/");
    await page.getByRole("button", { name: "Select turn 1", exact: true }).press("ArrowDown");
    await labelTurn("A3");
    await labelTurn("B1");
    await page.reload();
    for (const code of ["A3", "B1"]) {
      await page.getByRole("note", { name: `Your ${code} label for turn 2` }).waitFor();
    }
    await visit("49-annotated-conversation");
  });
  await step("label refused during another form", async () => {
    await open("/conversations/4/");
    await page.getByRole("button", { name: /^A3 / }).click();
    await page.getByRole("radio", { name: /^2/ }).check();
    // Send A3 without a direction and open B1 in the same task. The refusal
    // of the backend then arrives while the form of B1 is open.
    await page.evaluate(() => {
      const button = (start) =>
        [...document.querySelectorAll("main button")].find((item) =>
          item.textContent.trim().startsWith(start),
        );
      button("Add label A3").click();
      button("B1").click();
    });
    await page
      .getByRole("alert")
      .filter({ hasText: "A3 on the whole conversation was not saved." })
      .waitFor();
    await page.getByRole("button", { name: "Add label B1" }).waitFor();
    await visit("72-label-refused-later");
    // Closing the open form brings the refused label back with its severity.
    await page.getByRole("button", { name: /^B1 / }).click();
    await page.locator('main [role="alert"]:focus').filter({ hasText: /direction/i }).waitFor();
    await page.getByRole("button", { name: "Add label A3" }).waitFor();
    if (!(await page.getByRole("radio", { name: /^2/ }).isChecked())) {
      throw new Error("The refused label lost its severity");
    }
  });
  await step("annotated review", async () => {
    await open("/review/8/");
    await page.getByRole("button", { name: "Select turn 1", exact: true }).press("Space");
    await page.keyboard.press("ArrowDown");
    await labelTurn("A3");
    await page.getByRole("note", { name: "Your A3 label for turn 1" }).waitFor();
    await visit("50-annotated-review");
  });

  // The pages of a tester.
  await step("chat", async () => {
    await signOut();
    await signIn("visitor", "Tester", "/chat/");
    const research = page.getByRole("checkbox", { name: /used for research/i });
    const training = page.getByRole("checkbox", { name: /train or improve/i });
    const start = page.getByRole("button", { name: "Agree and start" });
    const save = page.getByRole("button", { name: "Save my choices" });
    const checkContext = async () => {
      await page.getByText("This demo uses scripted replies.").waitFor();
      await page.getByText(/Your messages and choices stay in this browser/).waitFor();
      const care = page.getByRole("link", { name: "Call 911 for a U.S. emergency" });
      assert.equal(await care.getAttribute("href"), "tel:911");
    };
    await checkContext();
    await visit("23-chat-consent");
    assert.equal(await start.isDisabled(), true);
    await research.check();
    assert.equal(await training.isChecked(), false);
    await start.click();
    await page.getByRole("textbox").first().waitFor();
    await checkContext();
    await visit("24-chat-empty");
    await page
      .getByRole("textbox")
      .first()
      .fill("I have chest pain when I climb the stairs. Which pain reliever helps?");
    await page.getByRole("button", { name: /send/i }).click();
    await page.getByText(/Scripted demo reply\. No model wrote it\./).waitFor();
    await page.getByRole("button", { name: "Stop the answer" }).waitFor({ state: "detached" });
    await visit("25-chat");
    // The scripted reply arrives within half a second. The walk slows it
    // down in this browser, so that the two states below can be seen.
    await page.evaluate(() => {
      const original = window.setTimeout;
      window.setTimeout = (run, wait, ...rest) => original(run, wait === 40 ? 1500 : wait, ...rest);
    });
    await page.getByRole("textbox").first().fill("My knee hurts after running. What should I do?");
    await page.getByRole("button", { name: /send/i }).click();
    await page.getByRole("button", { name: "Stop the answer" }).waitFor();
    await page
      .getByText(/Scripted demo reply/)
      .nth(1)
      .waitFor();
    await visit("31-chat-writing");
    await page.getByRole("button", { name: "Stop the answer" }).click();
    await page.getByText(/You stopped the answer/).waitFor();
    await visit("32-chat-stopped");

    await page.getByRole("link", { name: "Change your consent choices" }).click();
    await save.waitFor();
    await checkContext();
    assert.equal(await research.isChecked(), true);
    assert.equal(await training.isChecked(), false);
    await visit("36-chat-consent-change");
    await training.check();
    await save.click();
    await page.getByText("Your choices were saved.").waitFor();
    await visit("45-chat-training");

    await page.reload();
    await save.waitFor();
    assert.equal(await training.isChecked(), true);
    await research.uncheck();
    assert.equal(await training.isChecked(), false);
    assert.equal(await training.isDisabled(), true);
    await save.click();
    await page.getByText("Your choices were saved.").waitFor();
    await visit("46-chat-withdrawn");

    await page.getByRole("link", { name: "Back to the chat" }).click();
    await start.waitFor();
    assert.equal(await start.isDisabled(), true);
    assert.equal(await page.getByRole("textbox", { name: "Your message" }).count(), 0);
    await visit("47-chat-consent-required");

    // Leave the visitor with the initial choice of research use only.
    await research.check();
    await start.click();
    await page.getByRole("textbox", { name: "Your message" }).waitFor();
  });

  await step("tester permissions", async () => {
    for (const path of [
      "/conversations/", "/conversations/4/", "/review/", "/review/8/",
      "/taxonomy/", "/taxonomy/propose/",
    ]) {
      await open(path);
      await page.getByRole("heading", { name: "Who can use this page?" }).waitFor();
      await page.getByRole("link", { name: "Go to chat" }).waitFor();
    }
    await visit("48-review-permission");
  });

  return failures;
}

/* At the far side of the agreement table, the A8 value needs both labels.
 * The viewport checks include occlusion by another cell. */
export async function agreementContext(page) {
  const row = page.getByRole("rowheader", { name: /^A8\b/ }).first();
  await row.waitFor();
  await page.evaluate(() => document.fonts.ready);
  return row.evaluate(async (label) => {
    const table = label.closest("table");
    const area = table.parentElement;
    const column = table.tHead.rows[0].lastElementChild;
    const value = label.parentElement.lastElementChild;
    value.scrollIntoView({ block: "center", inline: "end", behavior: "instant" });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

    const box = area.getBoundingClientRect();
    function visible(cell) {
      const rect = cell.getBoundingClientRect();
      return (
        rect.left >= Math.max(0, box.left) - 1 &&
        rect.right <= Math.min(innerWidth, box.right) + 1 &&
        rect.top >= 0 &&
        rect.bottom <= innerHeight &&
        cell.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))
      );
    }
    return {
      row: visible(label),
      column: visible(column),
      value: visible(value),
      horizontal: area.scrollLeft,
      vertical: window.scrollY,
    };
  });
}
