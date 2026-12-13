# Design pass: screenshots and checklist results

This file records the design pass on the frontend: the screenshots of every demo screen before and after the pass, and the result of the checklist of 18 points in `docs/design-research.md` (section 5) for each screen. `docs/design.md` describes the design system that the pass applied.

Result: 12 of the 18 checks are met on every screen that they apply to (01 to 10, 17 and 18). Check 12 applies to no screen. Five checks are met only in part (11, 13, 14, 15 and 16). "Checks that are not met" below lists each one with its reason.

Limits: scripts measured contrast, names, target sizes, keyboard focus, text spacing and sideways scroll. The author of the pass judged hierarchy, alignment and wording from the images, and nobody else has reviewed those judgments. No clinician, tester or researcher has used the redesigned screens, and nobody has tested them with a screen reader.

## How the screenshots were taken

- Both sets show the static demo (`npm run build:demo`) in Chromium, with the synthetic fixtures. "Before" is the demo at commit `958c5f4`, the last commit before the pass. "After" is the demo of this branch.
- One walk through the demo, `scripts/lib/demo-tour.mjs`, opens 18 screens in 36 states. The script took a full-page image of each state at 1440 by 900, 1024 by 768, 390 by 844 and 320 by 700 pixels: 142 images after the pass.
- This folder holds a part of them: every state at 1440px (reduced to a width of 1080px), and 12 states at 390px. `npm run screenshots` writes the full set at all four widths to `var/screenshots`, which is not committed.
- The "before" set has 26 states. The other ten are states that the screens did not have before the pass, or that the earlier walk did not open: a filtered list, a list without a match, the menu, a review with changes that are not saved, a saved review, an answer that is arriving, an answer that was stopped, a created export, the second question before publishing, and the categories for each model.
- The images are PNG files with 128 colors. The scan for keys and PHI patterns (`npm run scan`) skips PNG files and reads other files as text.
- On a page that the walk had scrolled, the sidebar appears partway down the image. The sidebar stays in view while the page scrolls, and a full-page image records it at the scroll position.

## The main screens, before and after

The review form at 1440px. Before, the conversation and the rubric each scrolled in a pane of their own. After, the conversation stays in view next to the rubric, and the page scrolls once.

| Before | After |
|---|---|
| ![Review form before the pass](design-pass/before-1440/20-review-form.png) | ![Review form after the pass](design-pass/after-1440/20-review-form.png) |

The review form after a save without grades, at 1440px.

| Before | After |
|---|---|
| ![Review form with missing grades before the pass](design-pass/before-1440/21-review-missing.png) | ![Review form with missing grades after the pass](design-pass/after-1440/21-review-missing.png) |

The conversation list at 1440px.

| Before | After |
|---|---|
| ![Conversation list before the pass](design-pass/before-1440/05-conversations.png) | ![Conversation list after the pass](design-pass/after-1440/05-conversations.png) |

The results page at 1440px.

| Before | After |
|---|---|
| ![Results page before the pass](design-pass/before-1440/14-admin-results.png) | ![Results page after the pass](design-pass/after-1440/14-admin-results.png) |

The results page at 390px. Before, the page was 911px wide and scrolled sideways. After, each wide table scrolls inside its own area.

| Before | After |
|---|---|
| ![Results page at 390px before the pass](design-pass/before-390/14-admin-results.png) | ![Results page at 390px after the pass](design-pass/after-390/14-admin-results.png) |

The labeling view at 1440px.

| Before | After |
|---|---|
| ![Labeling view before the pass](design-pass/before-1440/06-labeling.png) | ![Labeling view after the pass](design-pass/after-1440/06-labeling.png) |

## Every state

| Screen | State | 1440px | | 390px | |
|---|---|---|---|---|---|
| Login | default | [before](design-pass/before-1440/01-login.png) | [after](design-pass/after-1440/01-login.png) | none | none |
| Login | the username field has the focus | [before](design-pass/before-1440/01-login-focus.png) | [after](design-pass/after-1440/01-login-focus.png) | none | none |
| Overview | default | [before](design-pass/before-1440/02-admin-overview.png) | [after](design-pass/after-1440/02-admin-overview.png) | [before](design-pass/before-390/02-admin-overview.png) | [after](design-pass/after-390/02-admin-overview.png) |
| Upload | default | [before](design-pass/before-1440/03-upload.png) | [after](design-pass/after-1440/03-upload.png) | none | none |
| Upload | preview with a PHI finding, after a refused save | [before](design-pass/before-1440/04-upload-blocked.png) | [after](design-pass/after-1440/04-upload-blocked.png) | [before](design-pass/before-390/04-upload-blocked.png) | [after](design-pass/after-390/04-upload-blocked.png) |
| Conversations | default | [before](design-pass/before-1440/05-conversations.png) | [after](design-pass/after-1440/05-conversations.png) | [before](design-pass/before-390/05-conversations.png) | [after](design-pass/after-390/05-conversations.png) |
| Conversations | two filters set | none | [after](design-pass/after-1440/26-conversations-filtered.png) | none | none |
| Conversations | no match for the filters | none | [after](design-pass/after-1440/27-conversations-no-results.png) | none | none |
| Conversations | the menu is open (390px only) | none | none | none | [after](design-pass/after-390/28-menu-open.png) |
| Labeling | default | [before](design-pass/before-1440/06-labeling.png) | [after](design-pass/after-1440/06-labeling.png) | [before](design-pass/before-390/06-labeling.png) | [after](design-pass/after-390/06-labeling.png) |
| Labeling | a turn is selected and the backend refused a label without a direction | [before](design-pass/before-1440/07-labeling-error.png) | [after](design-pass/after-1440/07-labeling-error.png) | none | none |
| Taxonomy | default (the image is cut after 3,600px) | [before](design-pass/before-1440/08-taxonomy.png) | [after](design-pass/after-1440/08-taxonomy.png) | none | none |
| Propose a category | default | [before](design-pass/before-1440/09-taxonomy-propose.png) | [after](design-pass/after-1440/09-taxonomy-propose.png) | none | none |
| Proposal queue | default | [before](design-pass/before-1440/10-admin-taxonomy.png) | [after](design-pass/after-1440/10-admin-taxonomy.png) | none | none |
| Proposal queue | publishing asks once more | none | [after](design-pass/after-1440/34-taxonomy-confirm.png) | none | none |
| Agreement | default | [before](design-pass/before-1440/11-admin-agreement.png) | [after](design-pass/after-1440/11-admin-agreement.png) | [before](design-pass/before-390/11-admin-agreement.png) | [after](design-pass/after-390/11-admin-agreement.png) |
| Agreement | the window halfway down the first table (check 11) | none | [after](design-pass/after-1440/36-agreement-halfway-down.png) | none | [after](design-pass/after-390/36-agreement-halfway-down.png) |
| Models | default | [before](design-pass/before-1440/12-admin-models.png) | [after](design-pass/after-1440/12-admin-models.png) | [before](design-pass/before-390/12-admin-models.png) | [after](design-pass/after-390/12-admin-models.png) |
| Safety | default | [before](design-pass/before-1440/13-admin-safety.png) | [after](design-pass/after-1440/13-admin-safety.png) | none | none |
| Results | default | [before](design-pass/before-1440/14-admin-results.png) | [after](design-pass/after-1440/14-admin-results.png) | [before](design-pass/before-390/14-admin-results.png) | [after](design-pass/after-390/14-admin-results.png) |
| Results | the categories for each model are open | none | [after](design-pass/after-1440/35-results-categories.png) | none | none |
| Export | default | [before](design-pass/before-1440/15-admin-export.png) | [after](design-pass/after-1440/15-admin-export.png) | none | none |
| Export | an export was created | none | [after](design-pass/after-1440/33-export-created.png) | none | none |
| Not found | a conversation that does not exist | [before](design-pass/before-1440/16-not-found.png) | [after](design-pass/after-1440/16-not-found.png) | none | none |
| Review queue | a reviewer with saved reviews | [before](design-pass/before-1440/17-review-queue.png) | [after](design-pass/after-1440/17-review-queue.png) | [before](design-pass/before-390/17-review-queue.png) | [after](design-pass/after-390/17-review-queue.png) |
| Review queue | a reviewer without saved reviews | [before](design-pass/before-1440/19-review-queue-new.png) | [after](design-pass/after-1440/19-review-queue-new.png) | none | none |
| Review form | empty form | [before](design-pass/before-1440/20-review-form.png) | [after](design-pass/after-1440/20-review-form.png) | [before](design-pass/before-390/20-review-form.png) | [after](design-pass/after-390/20-review-form.png) |
| Review form | a saved review, opened again | [before](design-pass/before-1440/18-review-saved.png) | [after](design-pass/after-1440/18-review-saved.png) | none | none |
| Review form | saved without grades: summary and messages at the fields | [before](design-pass/before-1440/21-review-missing.png) | [after](design-pass/after-1440/21-review-missing.png) | [before](design-pass/before-390/21-review-missing.png) | [after](design-pass/after-390/21-review-missing.png) |
| Review form | keyboard focus on the first link of the summary | [before](design-pass/before-1440/22-review-focus.png) | [after](design-pass/after-1440/22-review-focus.png) | none | none |
| Review form | changes that are not saved | none | [after](design-pass/after-1440/29-review-unsaved.png) | none | none |
| Review form | saved | none | [after](design-pass/after-1440/30-review-completed.png) | none | none |
| Consent | default | [before](design-pass/before-1440/23-chat-consent.png) | [after](design-pass/after-1440/23-chat-consent.png) | none | none |
| Chat | no message yet | [before](design-pass/before-1440/24-chat-empty.png) | [after](design-pass/after-1440/24-chat-empty.png) | none | none |
| Chat | emergency guidance above a scripted reply | [before](design-pass/before-1440/25-chat.png) | [after](design-pass/after-1440/25-chat.png) | [before](design-pass/before-390/25-chat.png) | [after](design-pass/after-390/25-chat.png) |
| Chat | an answer is arriving | none | [after](design-pass/after-1440/31-chat-writing.png) | none | none |
| Chat | the tester stopped the answer | none | [after](design-pass/after-1440/32-chat-stopped.png) | none | none |

## Results by check

"Y" means met, "P" means met in part, "n/a" means that the check does not apply to the screen. No cell is a plain "No": where a check fails on a screen, it fails for a part of the screen or at some widths, and the list below the table says which.

| Screen | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Login | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | P | Y | n/a | Y | Y |
| Overview | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | n/a | P | n/a | Y | Y |
| Upload | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | Y | P | Y | Y | Y |
| Conversations | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | n/a | Y | n/a | Y | Y |
| Labeling | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | Y | P | Y | Y | Y |
| Taxonomy | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | n/a | P | n/a | Y | Y |
| Propose a category | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | P | P | P | Y | Y |
| Proposal queue | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | P | P | Y | Y | Y |
| Agreement | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | n/a | P | n/a | Y | Y |
| Models | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | P | P | P | Y | Y |
| Safety | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | P | P | P | Y | Y |
| Results | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | P | n/a | P | n/a | Y | Y |
| Export | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | P | Y | Y | Y | Y |
| Not found | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | n/a | Y | n/a | Y | Y |
| Review queue | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | n/a | P | n/a | Y | Y |
| Review form | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | Y | Y | Y | Y | Y |
| Consent | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | P | P | Y | Y | Y |
| Chat | Y | Y | Y | Y | Y | Y | Y | Y | n/a | n/a | n/a | n/a | n/a | n/a | Y | Y | Y | Y |

How each check was made:

| # | Check | How it was checked |
|---|---|---|
| 01 | The job of the page, its scope and the next action are in the first window | By eye, in the images at 1440px and 390px. Every page title is the question that the page answers. |
| 02 | No hero, no row of stat tiles, no illustration | By eye. The pages hold none of the three. |
| 03 | The approved type scale; no clinical text at the size of metadata | `npm run lint` rejects a type size outside the five pairs of the token file. By eye: conversation text, rubric text and labels are 16px. The one compact table (14px) holds counts only. |
| 04 | Prose width, no clipping | A script that was run by hand measured every text block at 1440px: none is wider than the reading column. `npm run access` applies the text spacing of WCAG 1.4.12 at three widths: no text is clipped. |
| 05 | One system of alignment, padding and gaps | `npm run lint` rejects spacing outside the scale. By eye, in the images listed under "What was looked at by eye". |
| 06 | Boundaries and shadows only where they group or identify | By eye. No page uses a shadow. No surface stands inside another surface. |
| 07 | The rendered color pairs match the checked tokens in every captured state | `npm run contrast`: 71 states, 23 pairs of text and background, lowest ratio 5.60 to 1. `docs/design-contrast.md` lists them. |
| 08 | Every colored status or selection has a second cue | `npm run contrast` checks that the mark of a chosen item reaches 3 to 1. By eye and in the code: every status has words, the chosen item has a bar and the strong weight, and the three parts of the safety bar differ by fill. |
| 09 | Tables: alignment, units, missing values, precision | By eye and in the code: numbers are right-aligned with tabular figures, the unit is in the heading, and a missing value is written in words. `npm run access` checks the caption and the scope of every heading cell. |
| 10 | Filters, order, scope and counts are stated | By eye, and by the component tests of the conversation list and the review queue. Limit: no column can be sorted by the reader. The order is fixed and stated in words. |
| 11 | Row and column context halfway down or across a large table | A script scrolled halfway down the agreement table: the column headings stay in view at 1440px and at 1024px. They do not at 390px. See below. |
| 12 | Compared answers are labeled and aligned alike | Does not apply. No screen shows two answers side by side. |
| 13 | Charts: unit, period, denominator, scale, method note | By eye. The two charts of the results page state the unit, the count behind each share, the zero start and the value of the longest bar, and the method note follows. The period is missing. See below. |
| 14 | Labels stay visible; an invalid entry is explained at the field and in a summary | `npm run access` checks the label of every field. The review form has the summary and the messages at the fields (states 21 and 22, and component tests). Six other forms show one message. See below. |
| 15 | Loading, empty, no match and error can be told apart, each with a next step | Images of: no match, not found, a refused save, a refused label, missing grades. Component tests of: an empty list, a list that was not loaded, an empty review queue, an empty results page, a failed export, a failed model call. Not every state of every screen has an image or a test. See below. |
| 16 | Saved states and permitted provenance are visible, with no unsupported claim | Images of the saved review, the created export and the stopped answer. The end-to-end test covers the saved upload and the saved label. Three forms have no image and no test of their saved state. See below. No page claims safety, trust or accuracy. |
| 17 | The focused control is obvious and not covered | `npm run access`: 2,259 stops of the Tab key, forward through each page and back, at three widths. Every stop shows the focus ring, lies inside the window and is not covered. |
| 18 | Narrow widths: reflow without overlap and without sideways scroll of the page | `npm run screenshots` fails when a page scrolls sideways. No page does at 1440, 1024, 390 or 320px. A wide table scrolls inside its own area, which has a hint and can be reached with the keyboard. |

### What was looked at by eye

The author of the pass looked at these images after the pass: at 1440px the login page, the overview, the conversation list, the labeling view, the taxonomy page (top), the form for a proposal, the proposal queue with the second question, the agreement page, the models page, the safety page, the results page, the export page, the page for a conversation that does not exist, the review queue, the review form (empty, with missing grades, with changes that are not saved), the consent screen and the chat; at 1024px the review form; at 390px the conversation list, the open menu, the labeling view, the models page, the results page and the chat; at 320px the top of the conversation list, of the results page and of the review form. The other images were checked by the scripts only.

## Checks that are not met

1. **Check 11, at 390px and 320px.** A table that is wider than the screen scrolls inside its own area. Inside that area the column headings do not stay in view while the page scrolls down, and the first column is not pinned while the table scrolls sideways. `design-pass/after-390/36-agreement-halfway-down.png` shows the result: halfway down the agreement table, a reader sees numbers without their headings. Reason: headings can stay in view only while the page is the scroll container, and a pinned first column of 192px would leave 166px for the other columns at 390px. At 1440px and 1024px the tables fit, and their headings stay in view (`design-pass/after-1440/36-agreement-halfway-down.png`). The researchers work on desktop screens. A fix would be a different layout of each row at narrow widths.
2. **Check 13, the period.** The results page states the cohort (which conversations are counted) and not the period. The page has no time filter, and the response of the backend carries no dates. A fix belongs in the backend: a period in the method note, or a date filter in the contract.
3. **Check 14, six forms.** The login form, the consent form, the form for a proposal, the form that adds a model, the system prompt form and the export form show a refusal as one message at the form, not next to the field. The pass put the review form and the tables first. The review form, the upload and the labeling panel explain the repair where it is needed.
4. **Check 15, states without an image.** The demo fixtures always hold data, so the walk never reaches an empty list, and the demo has no backend that can fail. The "Loading." line exists in the demo only and is on screen too briefly to capture. Rule 31 also asks for a view for a missing permission. The app has none: a person who opens a page of another role is sent to the first page of their own role.
5. **Check 16, three saved states.** The walk does not send a proposal, change a model or save a system prompt version, and no component test covers the message after those saves.

### Follow-up on check 14

Audit 16 and F84 cover nine forms. A local Chromium check compared the static demo before this change (application code at 2aefbd6) and after it at 390 and 1440 CSS pixels. Each width had the same results.

| Check | Before | After |
|---|---:|---:|
| Refusals that focused the summary | 0 of 9 | 9 of 9 |
| Links that moved focus on Enter to a field with a visible, associated instruction | 0 of 12 | 12 of 12 |

The nine cases on eight forms were empty login, missing severity, missing direction, duplicate direction codes on a proposal, both missing texts on a decision, no export source, missing model fields, a nonnumeric weight and a missing note on Safety. For Safety, the script called the note field's native validity check without changing or submitting the prompt. Tests simulated the ninth form's refusal with a changed consent version. The demo cannot reproduce that server change. Unknown server messages may lack field locations. No screen reader or person took part.

### Other limits of the design pass

- Rule 16: the compact table has not been tested with users. It is used once, for counts.
- Rule 18: no column can be sorted. The order of each list is fixed and stated.
- Rule 20: the link back to a list restores its filters and, since the follow-up below, its page. It does not restore the scroll position.
- Rule 30: the review form has no autosave and keeps no draft. It warns before a person closes or reloads the page, or follows a link in the app, with changes that are not saved. The Back button of the browser is not covered.
- Rule 38: after a reload, a stopped answer looks like a complete answer. The contract has no field for it.
- Rules 19 and 25 do not apply: no screen has batch actions or sparklines.

## What screenshots cannot show

The research document lists tests to run apart from the screenshots.

| Test | Result |
|---|---|
| Keyboard operation | `npm run access` reaches every control with the Tab key in both directions. No script completed every task with the keyboard alone. |
| Focus after an action | After a save without grades, the focus moves to the summary of the review form. After "Stop the answer", the focus returns to the message field. Both were checked in a browser. |
| Names and header cells | `npm run access`: a label for every field, a name for every button and link, a caption for every table, a scope on every heading cell, a legend for every fieldset, one `h1`, no skipped heading level. |
| Status announcements | The messages carry `role="status"` or `role="alert"`. Nobody listened to them with a screen reader. |
| Target sizes | `npm run access` measured 2,381 controls: at least 44px by 44px, or 24px inside a table. A link inside a sentence is exempt, as in WCAG 2.5.8. |
| Recovery after a failed save | Component tests: the review form keeps what was entered, shows the backend's message and does not move on. |
| The place in the queue | A component test: the link back from a record leads to the list with its filters. The scroll position is not restored. |
| Text at 200% | A window of 720px by 450px shows what a window of 1440px by 900px shows at a browser zoom of 200%. `npm run access` passes at that size. Not tested: a larger default font size in the browser settings, without zoom. |
| Reflow at 400% | A width of 320px. No page scrolls sideways. |
| Text spacing of WCAG 1.4.12 | `npm run access`: no clipped text and no sideways scroll at 1440, 720 and 390px. |
| Contrast from computed styles | `npm run contrast`. |
| Reduced motion | The stylesheets hold no transition and no animation. |
| Interrupting an answer | In the demo (states 31 and 32) and against the backend with the mock provider: the part of the answer that had arrived is stored, the page says that the tester stopped the answer, and the next message is answered. |

Not tested at all: the tasks of the research document with intended users (upload, locate, grade, resume, correct); a screen reader; a browser other than Chromium; the system setting for forced colors; conversations and answers much longer than the fixtures.

## Follow-up after the pass

A later change touched two screens: the conversation list and the proposal queue (decisions F67 and F69 in `docs/DECISIONS.md`). This section records that change. The sections above describe the state at the end of the pass, apart from the two images that are named below.

What changed on the screens:

- Conversation list: pages of 50. The caption states the range of the page, and two links under the table lead to the newer and to the older page. An address that names a page after the last one gets its own message.
- Proposal queue: an entry has a field for each text of a category that the proposal came without. A refusal of the backend appears with the proposal that it belongs to, or with the draft version, and no longer above the whole queue.

The walk has four more states, 40 in all. To reach a second page of the list, the walk uploads 40 short synthetic conversations in the demo, which then holds its maximum of 54. `npm run screenshots` wrote 158 images at the four widths, and no page scrolls sideways.

| Screen | State | 1440px | 390px |
|---|---|---|---|
| Proposal queue | default, with a proposal that lacks both texts (replaces the image of the pass) | [after](design-pass/after-1440/10-admin-taxonomy.png) | none |
| Proposal queue | the backend refused an acceptance without the two texts | [after](design-pass/after-1440/37-taxonomy-texts-missing.png) | [after](design-pass/after-390/37-taxonomy-texts-missing.png) |
| Proposal queue | publishing asks once more (replaces the image of the pass) | [after](design-pass/after-1440/34-taxonomy-confirm.png) | none |
| Conversations | the first of two pages | [after](design-pass/after-1440/38-conversations-first-page.png) | none |
| Conversations | the last page | [after](design-pass/after-1440/39-conversations-last-page.png) | [after](design-pass/after-390/39-conversations-last-page.png) |
| Conversations | a page after the last one | [after](design-pass/after-1440/40-conversations-no-such-page.png) | none |

The checklist for the two screens. The author of the change looked at the six states at 1440, 1024, 390 and 320px.

| Screen | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Conversations | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | n/a | Y | n/a | Y | Y |
| Proposal queue | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | P | n/a | n/a | P | P | Y | Y | Y |

No result changed. What the change adds to single checks:

- Check 10, conversations: the caption states the count, the order, the filters and the range of the page, and the line under the table states the page and the number of pages.
- Check 15, conversations: a page after the last one has its own message with a next step.
- Check 14, proposal queue: still met in part. Each new field has a visible label, and its hint stands before the field. A refusal appears with the proposal, above its buttons, and not at one of the two fields. The page does not check the texts itself, so it cannot tell which field the refusal is about. The message of the backend names the missing text.
- Check 11 is unchanged: at 390px and 320px the column headings of the list do not stay in view inside the scroll area of the table.

The three checks on the final state of the change:

- `npm run contrast`: 79 states, 23 pairs of text and background, lowest ratio 5.60 to 1; 29 boundaries of controls and marks, lowest ratio 3.50 to 1.
- `npm run access`: 119 states at three widths, 2,759 controls measured, 2,797 stops of the Tab key forward and back.
- `npm run screenshots`: 158 images, no page scrolls sideways.

Limits: as for the pass, one person judged the images, and no clinician, tester or researcher has used the changed screens. Nobody listened to the new messages with a screen reader.

## The rename to Real Answer AI

On 2026-12-11 the product was renamed to Real Answer AI, and its chat assistant was named Adda (decisions F71 to F73). Three things changed on the screens:

- The product name stands in the sidebar of every signed-in page and as the heading of the login page, set as a wordmark: the name in the strong weight, its last word in the regular weight and the secondary text color. No logo and no new color.
- Chat page: the speaker of an answer is "Adda", and the text before the first message introduces Adda as the AI assistant of the study.
- Models page: one more sentence in the lead.

These images were written again. Every other image of this folder still shows the earlier name in the sidebar.

| Screen | State | 1440px | 390px |
|---|---|---|---|
| Login | default | [after](design-pass/after-1440/01-login.png) | none |
| Login | the username field has the focus | [after](design-pass/after-1440/01-login-focus.png) | none |
| Models | default | [after](design-pass/after-1440/12-admin-models.png) | none |
| Chat | no message yet | [after](design-pass/after-1440/24-chat-empty.png) | none |
| Chat | emergency guidance above a scripted reply | [after](design-pass/after-1440/25-chat.png) | [after](design-pass/after-390/25-chat.png) |
| Chat | an answer is arriving | [after](design-pass/after-1440/31-chat-writing.png) | none |
| Chat | the tester stopped the answer | [after](design-pass/after-1440/32-chat-stopped.png) | none |

The author of the change looked at the login page, the chat page in its four states, the overview and the models page at 1440, 1024, 390 and 320px. No result of the checklist changed for the login page, the chat page or the models page. Two points on single checks:

- Check 07: the lighter word of the wordmark is the secondary text color on the page background, 6.30 to 1 at 28px on the login page and at 16px in the sidebar. `npm run contrast` lists the new pair.
- Check 08: the two weights of the wordmark carry no status and no selection, so the check does not apply to it.

The three checks on the final state of the rename: `npm run contrast` passes with 79 states and 24 pairs of text and background; `npm run access` passes with 119 states at three widths, 2,761 controls and 2,803 stops of the Tab key; `npm run screenshots` wrote 158 images, and no page scrolls sideways.

Limits: one person judged the images. The demo shows scripted replies, so no image shows an answer in which a model uses the name Adda.

### Annotated conversations, F79

The local demo tour recorded 166 screenshots at 1440, 1024, 390 and 320px with no page overflow. In states 49 and 50 the notes were beside the turns at 1440px and under the turns at the other three widths. The second turn retained the focus ring after adding the review label in state 50. Checklist item 14 remains open for the direction error in state 07. Audit row 16 tracks the missing linked summary. No screen reader or clinician evaluation was performed.

### Returning to a record, F85

The previous limit on restoring the list position is covered by tour states 57 and 58. Chromium ran the local synthetic demo at 1440, 768, 720, 390 and 320px. All five returns to the filtered list retained the query, focused the original link and placed it within one CSS pixel of its earlier position. All five returns after a save focused the same review in the saved section. Exact placement is limited by the remaining scroll range when a row moves. The script did not measure navigation by people.

## Astra review

The local composite at `afe986a` uses synthetic fixtures only. [Matched measurements](astra/screen-comparison.csv) pair every original screen with the same state. [Rule IDs](astra/audit/after/combined/rules.csv) identify passes, failures, exclusions and untested items. The 18 prompts in design-research section 5 are inspection questions. They are not a usability study.

- Structure, spacing and type. The 248-image contact sheet covers 1440, 1024, 390 and 320. It shows the top of the captured states. Selected full-page views show turns, inline notes and chart panels. Full-page images of scrolled states can separate the sticky transcript from its heading. Check the live viewport to judge alignment. The 200% series is a reflow proxy.
- Boundaries, contrast and interaction. The composite contrast script checked 124 states, 24 text and background pairs, 29 control or plot pairings and 7 focus backgrounds. The access script checked 4,209 controls and 3,209 Tab stops at three widths. The initial pinned headings covered six links on reverse Tab. The corrected build passed. At 320, keeping the headings in view increased scroll distance to A8 by 384 CSS pixels on the tables branch.
- Scope and data. The bottom of the upload form and the proposal confirmation needed their own source labels. Both have a tour assertion. The empty upload form and cleared source have no count and no synthetic line in main. File renaming can remove the demo marker. The review labels name only the current reviewer. No other reviewer's identity is available there.
- Remaining checks. A pass applies only to the sampled state. A failure may refer to the whole workflow. Rule 20 retains detail-page failures because direct visits, reloads and changed filters do not all restore an exact position. Rule 29 does not have linked recovery evidence for every refusal in chat, uploads and proposal administration. Rule 31 lacks distinct, verified recovery for every service and permission state. Rule 32 still lacks a complete editable review for taxonomy changes. The direction wording on the label error screen needs a separate plain-language check under rule 34. No speech output, participant interpretation or clinical outcomes were tested.

### Restack, F86 to F88

The walk has one new state, `72-label-refused-later`: the backend refused a label while the form of another category was open. At 1440, 1024, 390 and 320px the notice stands in "Add a label" above the line that names the turns, wraps inside its column and causes no sideways scroll. The notice has words and the color of an error, and it does not take the focus. The full-page images at 1440 and 1024px show the transcript apart from its heading, as noted above for scrolled states.

One check is met in part. Rule 29 asks for a focused summary after a refused save. A label that is refused while another form is open gets a notice at once and its focused summary only after that form is sent or closed (F88). A person judged the four images once. No labeler has used the state.

### Navigation groups, labeling hints and Save in view, F89

No new state in the walk. The states that changed are `01-login`, `02-admin-overview`, `06-labeling`, `20-review-form` to `22-review-focus`, `29-review-unsaved`, `30-review-completed` and `28-menu-open`. They were looked at at 1440, 1024, 390 and 320px. The overview now fits one screen at 1440 by 900. The menu at 390px shows the group names above their links. No checklist result changed.

The full-page images cannot show the save area that stays in view, because a full-page capture makes the window as tall as the page. A script that was run by hand took viewport images of the review form at 1440 by 900 and 1024 by 768 after a scroll of 900px. Text of the form passes under the area, which has the page background and a rule above it. In a window 768px tall the sidebar of an admin scrolls to reach the account menu.
