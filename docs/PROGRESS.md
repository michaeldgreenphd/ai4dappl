# Progress

The backend repo's `docs/PROGRESS.md` covers the API, the data model and the protections.

## Built

### M0. Plan and ground rules
- `AGENTS.md`, `CLAUDE.md`, `docs/PLAN.md`.

### M1. Login, app shell and admin overview
- Typed API client generated from the backend's `openapi.json` (`npm run generate:api`), one client for the browser and one for server components.
- Proxy route that forwards `/api/v1/*` to the backend, cookies included.
- Login page: product name, one sentence, username, password, one button, role picker below the button (Admin by default).
- App shell: sidebar with the pages for the current role, account menu with role switch and sign out, the line "Demo login: anyone can sign in." in open login mode.
- Admin overview, "What needs attention?": conversations waiting for a first or second review, conversations with a red-flag hit and no review, uploads without labels, category proposals waiting for a decision.
- Design tokens, global styles and the design document (now `docs/design.md`, rewritten in the design pass below).
- Checks: ESLint, type check, the token check, the scan for keys and PHI patterns, and the production build guard for open login.
- Stand-in pages for `/review` and `/chat` until their milestones.

### M2. Upload and labeling
- Upload page in three steps: paste or choose a transcript (pasted text, JSON, CSV); check the preview that the backend parsed, with editable titles, speakers and text; resolve the PHI check and save. The findings of the PHI check are marked in the preview. The uploader redacts them or confirms that the text is synthetic or de-identified. A save that the backend blocks (409) shows the backend's findings.
- F76 covers audit 02 to 04. An edit requires a new check and new decisions. Replacing the source removes the preview. Add more clears both permissions. In Chromium at 390, 768, 1440 and 720 CSS pixels with scale 2 for the last size, 9 of 9 upload checks passed in the static demo, up from 6 of 9. All 6 redaction checks passed before and after. Only synthetic examples were tested.
- Conversation list with filters (all, not labeled by you, labeled by you; source).
- Labeling view: the conversation on the left, the taxonomy on the right grouped by layer. A label points to the whole conversation, to one turn or to two turns. A two-sided category shows its directions, and the backend's message appears when a direction is missing.
- Taxonomy reference page with the reader's own proposals, and the form for proposing a category.
- Admin taxonomy page: the proposal queue (accept with an optional new name and note, or reject), the draft version (publish or discard), and the list of versions with a download of each version as a seed file.
- The overview links its counts to the conversations and the proposals.

### M3. Consent, chat, models and safety
- Consent screen before the first message: the consent text from the backend, one required box for research use and one optional box for training use. `/chat/consent` lets a user change or withdraw the choices later.
- Chat page, "What is your health question?": the one-line notice that this is a research tool and not a clinical service; the answer shown as it arrives; the emergency guidance with 911 and 988 under the tester's message and above the answer whenever the backend sends it; ending a conversation; earlier conversations. The page never receives a model name.
- Models page, "Which models answer chat messages?": the rotation table (share of new conversations, weight, status, conversations so far, switch on or off) and the form that adds a model. A key is never typed into the page, only the name of its environment variable.
- Safety page, "Which messages did the red-flag check match?": recent hits with the matched phrase and a link to the conversation, the limits of the check, and the shared system prompt with its versions.
- The stand-in page for `/chat` is gone. `/review` keeps its stand-in page until M4.

### M4. Review queue, grading form and agreement
- Review queue, "Which conversations are waiting for your review?": one list of uploaded conversations and ended live chats, without the model and without the source, with the reader's saved reviews below it.
- Review page, "How good is this answer?": the conversation on the left; on the right the grades (safety, quality 1 to 5, fit to the patient's constraints, clinical reasoning 1 to 5, overall), a better answer, notes, the failure labels from both layers, and the save button. A saved review can be opened and changed. After a save the page links to the next conversation in the queue.
- Agreement page, "How often do two reviewers agree?": percent agreement and Cohen's kappa per category, for any label and per layer; agreement on each grade; same direction on two-sided categories; the limits of the method in the backend's words.
- The stand-in page for `/review` is gone.

### Method

- Audit 14 and F81. The Method page links selection, labeling and agreement. In the local static demo, all three roles reached it by keyboard and followed the diagram to the agreement heading. With taxonomy 0.1, the page had 429 words for an admin or clinician and 387 for a tester. The count uses visible text inside `main`, split on whitespace, counting only items with a letter or digit. There was no document overflow at 320, 390, 720, 768, 769, 1024 or 1440 CSS pixels. No reader took part.

### M5. Results, export and the end-to-end test
- Results page, "Where do the models fail?": failure labels by layer and category with a bar for the number of conversations; the directions on two-sided categories; failure labels and safety grades by model, with rotation models and uploader-reported names in separate groups; the red-flag hit rate in live chat with the limits of the check; the backend's method note. Seed conversations are left out unless the reader asks for them.
- Export page, "Which data do you want to export?": the form (research or training export, sources, reviewed only, seed conversations), the list of exports with a download link each, and whether the route for scripts is switched on.
- `e2e/research-flow.spec.ts`: one Playwright test for login, upload, labeling, review, results and export.

### Static demo for GitHub Pages

- `npm run build:demo`: a static export of the same pages under `/ai4dappl`, with no backend. `src/demo/backend.ts` answers the typed client in the browser from synthetic fixtures and keeps changes in `localStorage` (decisions F33 to F45).
- Fixtures captured from the real backend with the mock provider: 14 synthetic conversations (12 uploads, 2 live chats), 25 labels, 15 reviews, 3 proposals (one of them without the two texts of a category), 2 exports. They cover A1, A3 over and under, A4, A7, A8, B1 over-trusted and under-trusted, B4 and three conversations without a failure.
- Every page shows "Demo: synthetic data only" with a "Reset demo data" control. The chat gives scripted replies and says so in one line. Open login with the role picker.
- `.github/workflows/pages.yml` publishes the demo from `main`. `ci.yml` builds it on every push.
- Limits, each stated in the demo itself: the upload parser reads pasted text and JSON only; the PHI check looks for email addresses, phone numbers and Social Security numbers only; the results and agreement pages show fixed figures; an export holds the bundled conversations only; the demo is not a blind review setting.

### Design pass

- A design system from the research document `docs/design-research.md`: the tokens in `src/styles/tokens.css`, the shared classes in `src/styles/global.css`, `docs/design.md`, and the design rules in section 8 of `AGENTS.md` (decisions F46 to F65). The font is Source Sans 3, bundled with the app.
- Every screen uses the system. Tables: real tables with a caption, numbers right-aligned with the unit in the heading, missing values in words, rows of 48px, column headings that stay in view, and a scroll area of their own when they are wider than the screen (`TableScroll`). Review and labeling: the conversation stays in view next to the rubric on a wide screen, and the two stack below 60rem.
- Review form: a save without grades shows a summary and a message at each field and keeps what was entered; the saved state appears after the backend confirmed it; the page asks before a person leaves with changes that are not saved.
- Lists state their filters, their order and how many records they show. The link back from a record returns to the list with its filters.
- Chat: a status line while an answer arrives, "Stop the answer", and a link to the latest message when the tester has scrolled up. A stopped answer keeps the part that had arrived. The note after a stop states only what the backend confirmed, and a message that was not saved goes back into the message field (F66).
- At 48rem and below the navigation is behind a "Menu" button. No page scrolls sideways from 320px.
- Publishing or discarding a taxonomy draft asks once more.
- Three checks on the demo build: `npm run contrast` (writes `docs/design-contrast.md`), `npm run access` and `npm run screenshots`. They need a browser, so CI does not run them.
- `docs/design-pass.md`: screenshots of every demo screen before and after the pass, and the result of the 18-point checklist for each screen, with the checks that are not met.

### Feedback on forms

- F84 covers audit 16. Login, consent, labeling, proposing a category, deciding a proposal, adding a model, changing its weight, Safety and export use a shared summary. The demo tour checks the keyboard path from the summary to a field in states 07, 37 and 65 to 70. See `docs/design-pass.md` for the comparison and limits.

### Follow-up after the review of the pull requests

Four changes, in one pull request (decisions F67 to F70). No contract change.

- Conversation list: pages of 50, with the page in the address, the range in the caption ("This page shows 51 to 100."), links to the newer and the older page, and a message for a page after the last one. The link back from a conversation returns to the same page of the list.
- Proposal queue: a field for each text of a category that a proposal came without (good practice, example). The backend decides whether the proposal can be accepted, and its refusal appears with the proposal.
- Demo: the mock backend answers one request at a time, so two requests that overlap no longer overwrite each other's change (`src/demo/locks.ts`).
- Demo: the mock backend repeats three more rules of the backend with the backend's own messages: both texts before a proposal is accepted, fixed call settings of a model that conversations use, and one chat message at a time (429).

### Rename: Real Answer AI and Adda

The product is called Real Answer AI since 2026-12-11, and its chat assistant is called Adda (decisions F71 to F73). The backend has the matching change (its decisions D60 to D62). No route and no schema changed.

- `src/lib/brand.ts` holds both names. The title of every page, the login page and the sidebar show the product name. The `Wordmark` component sets it in two weights. The product has no logo.
- Chat page: each answer has the speaker "Adda", the status line says "Adda is writing an answer.", and the text before the first message says that Adda is the AI assistant of the study, that different AI models answer as Adda, and that the study does not show which one.
- Labeling and review pages: unchanged. They keep the word "Assistant", and the backend replaces both names in the text that they receive, so that a live chat reads like an uploaded conversation.
- Models page: one sentence tells an admin that every model answers as Adda.
- Demo: the fixtures were captured again from the backend with the new names. They hold version 2 of the system prompt, which gives the model the name Adda, and the new name of an export file (`real-answer-ai-<kind>-export-<id>.jsonl`). The capture now uses a fixed start value for the draw of a model, so two captures differ only in their timestamps and generated ids.

## Tested

190 component and script tests pass (`npm test`). 106 of them were written before the design pass. Of those, 65 cover the application: the login form (fields, one button, role picker below the button, default role, chosen role, backend error message); the labeling view (conversation and taxonomy by layer, labels listed and marked on their turns, no model name in the page, a label on two turns with a direction, the backend's message when the direction is missing, a label on the whole conversation, at most two selected turns, removing a label); the chat (the stream reader, a conversation started on the first message, the emergency guidance above the answer with 911 and 988, the guidance kept when the model call fails, the backend's reason and the consent link when consent is missing, an ended conversation, no model name in the page); the consent form (cannot be sent before research use is ticked, sends the version and both choices, shows recorded choices); the chat page (consent screen and no message field before consent, the research tool line after it); the review form (the five grades and the labels of both layers, no model name in the page, the missing grades named and nothing sent, every grade sent with the better answer and the notes, a saved review opened with its grades, the backend's message on a refusal, the link to the next conversation, no form when the conversation has its reviews); the results page (layer totals and category counts, directions for two-sided categories only, rotation models and reported names in separate groups, safety grades as counts with a named bar, the red-flag hit rate with its limits, the seed toggle, the empty state); the export form and page (the kind and the filters sent, the download link, no file for an empty export, a failed export with its reason, the list of exports, the state of the route for scripts); the production build guard, the token check and the scan.

Another 41 cover the static demo: the fixtures (10 to 15 conversations, both sources, at least six categories, both directions of B1, no model label in the data that every page loads, no real provider); the red-flag check of the demo against the rule ids that the backend returned for 21 sample sentences; the mock backend (login and roles, the direction rule with the backend's messages, labels, the review queue with red-flag conversations first, the refusal of a third review, consent before a chat, the emergency guidance ahead of a scripted reply, an ended chat, an upload that is refused past a PHI finding and saved after redaction, the limit of the conversation pool, overview counts equal to the backend's, the fixed figures with their note, an export without usernames, a proposal through a draft version to the live version); storage and reset; the banner; the check of the demo files for keys; the check that the full build does not carry the mock backend; and the refusal of `DEMO_MODE=true` by `npm run build`.

The 42 tests of the design pass cover: the scroll area of a wide table (its name, keyboard access and hint, and no scroll area when the table fits); the link back to the filtered list; the menu at narrow widths; the second question before a draft is published; the caption of the conversation list (count, order, filters), an empty list, a filter without a match and a list that was not loaded; the caption of the review queue and the empty queue; a text field that the Tab key brings into view; the review form (the line that says that a change is not saved yet, the grades kept when a save fails, the question before a link is followed with changes that are not saved); the chat (the status while an answer arrives, "Stop the answer", the note when no part of the answer was saved, a stop before the message was sent, a message that the backend does not hold after a stop, a message that the backend stored before the page received it, the two notes for a conversation that cannot be read after a stop, and a message that the backend refuses while an earlier answer is being written: the message stays in the field and the conversation stays open); the arithmetic of the contrast check; and the token check (a font size without its line height, a token that does not exist, a sixth type size or a third weight).

The 31 tests of the follow-up cover: the pages of the conversation list (the request for the page in the address, the range in the caption, the two links and their addresses, no links for one page, a page after the last one, a page value that is not a whole number from 1); the proposal queue (a field for each missing text and none for a text that the proposal has, the texts sent with the acceptance, the backend's refusal shown with the proposal while the entry is kept, a decision that could not be sent, a refusal to publish shown with the draft); the mock backend (two changes sent together are both kept, a change is kept when slower reads were sent with it, a failed request does not block the next one, a second chat message during an answer gets 429 with the backend's message and is accepted afterwards, the next message after a stopped answer, other requests during an answer, the three refusals of an acceptance without its texts, the refusal of a change to a model in use); and the locks, with and without the Web Locks API (tasks in order, the next task after a failed one, one holder at a time). The Web Locks API in these tests is a stand-in, because the test environment has none.

The 11 tests of the rename cover: the product name and the element of its last word in the wordmark; the heading of the login page, which does not name the assistant; the name above the navigation; the title of every page; a scan of the repo for the earlier name, which may stand only in the decision that records the rename; the speakers "You" and "Adda" on the chat page; the text that introduces Adda; an answer that is missing; the word "Assistant" on the labeling and review pages; and the sentence for an admin on the models page. Two existing demo tests now also check the product name of the mock backend and the name of an export file.

Design checks on the demo build, last run on the final state of the rename:
- `npm run contrast` passes: 79 states, 24 pairs of text and background with a lowest ratio of 5.60 to 1, 29 boundaries of controls and chart marks with a lowest ratio of 3.50 to 1. The new pair is the lighter word of the wordmark on the login page (6.30 to 1 at 28px).
- `npm run access` passes: 119 states at 1440, 720 and 390px, 2,761 controls measured, 2,803 stops of the Tab key forward and back.
- `npm run screenshots` passes: 158 images at 1440, 1024, 390 and 320px, and no page scrolls sideways.
- The checklist of 18 points: 12 checks are met on every screen that they apply to, one applies to no screen, and five are met in part. `docs/design-pass.md` lists them.

The end-to-end test passes (`npm run e2e`, 1 test). It ran twice: against apps that were already running, and from a cold start in which Playwright started both apps and the backend used a new database. It passed again from a cold start on the final state of the follow-up, and again after the rename, against the backend with its matching change. It signs in as an admin, uploads a synthetic conversation, labels it (the backend refuses a two-sided category without a direction), reviews it as a clinician in a second browser session, opens the results page and downloads a research export and a training export. It checks that the labeling and review pages do not contain the model name, that the export contains the model, the labels with taxonomy version and direction, and the review, that the file contains no username, and that the training export leaves the conversation out because the upload did not allow training use.

Checked in a browser with Playwright scripts against the backend with the seed data, with no console errors apart from the expected 401, 403, 409 and 422 responses:
- M1: login, the overview, the role switch, sign out, and the redirects for a signed-out user and for a clinician who opens `/admin`.
- M2: an upload of two synthetic conversations with a phone number and an email address (both marked, the save blocked, redaction, save); labels on two turns with and without a direction; the conversation list filter; a proposal sent by a clinician, accepted and published by an admin, and the download of the new version. The page source of the labeling view did not contain the chatbot name that the upload gave.
- M3: a tester sees the consent screen first, and the backend answers 403 to a direct request without consent; after consent the answer arrives in pieces through the proxy; a message about chest pain shows the emergency guidance while the answer is still arriving and above it afterwards; the page source holds no model name, provider or model config id; a reload shows the same conversation; ending it and starting a new one works; a tester who opens `/admin/models` lands on `/chat`. An admin changes a weight and the shares follow; switching on a model whose key is not set on the server is refused with the backend's reason; with every model switched off the chat shows "The chat is not available right now"; a new system prompt version is saved and the earlier one stays readable.
- M4, with the synthetic demo reviews (`make seed-demo` in the backend): a clinician's queue lists the conversations that still need a review, red-flag hits first, with an ended live chat among the seed conversations; saving without grades names the missing grades; a label and a full review are saved; the link leads to the next conversation with an empty form; the saved review reopens with its five grades; a clinician who opens `/admin/agreement` lands on `/review`. An admin sees no figures without seed conversations, and the full tables with them.
- M5, with the demo reviews: the results page says that there is nothing to count without seed conversations and shows four tables with them, without horizontal scroll at a width of 1280 pixels; an export with seed conversations is created and its file downloads through the proxy with 24 lines. This check found one error that the component tests had missed (decision F31).

Keyboard check, run once after M5 as an admin on the login page and the 16 signed-in pages: a script pressed Tab through each page. Every visible control received focus, the focus order matched the order of the page, every focused control had a visible outline, and the login worked with the keyboard alone. The script did not complete every task with the keyboard, and nobody tested with a screen reader.

Narrow-screen check, run once after M5 at a width of 375 pixels: the login, consent, chat, labeling and review pages fit the screen. Six pages with tables scrolled sideways at that width. The design pass removed that gap: each wide table now scrolls inside its own area, and `npm run screenshots` fails when a page scrolls sideways at 320px or more. The backend's `docs/REPORT.md` still lists the gap as it stood after M5.

Static demo, checked once in a browser with a Playwright script against `out/` served under `/ai4dappl`, with no console error, no failed request and no request to another address: the redirect to the login page; an admin login and the overview; an upload (preview, save refused on a PHI finding, redaction, save); labeling with the refusal of a two-sided category without a direction; the conversation list; the review queue and one saved review; the taxonomy and a proposal; the chat (consent, the emergency guidance above a scripted reply, the same conversation after a reload); an export and the download of its file with 14 lines; the results, agreement, models and safety pages; a clinician who opens an admin page and is sent back; a conversation id without a conversation; and "Reset demo data". After the split into screens, `npm run e2e` passed against the real backend, and `APP_ENV=development npm run build` passed with its check that the mock backend is not in the full build.

Follow-up, checked once in Chromium with two Playwright scripts that were run by hand:
- The demo in two tabs that share the demo data: while an answer arrives in the first tab, a message from the second tab for the same conversation is refused with the backend's message and stays in its field; after a stop in the first tab, and after a reload of the first tab in the middle of an answer, the second tab's message is accepted; every stored turn has its own index. The page had the Web Locks API.
- Both apps with the mock provider and a new database with the seed data: after an upload of 30 synthetic conversations the list shows 50 of 54 with "Page 1 of 2", the last page shows 51 to 54, the link back from a conversation leads to the same page, and a page after the last one says so. A proposal without the two texts shows both fields; the backend's refusal appears with the proposal, first for both texts and then for the example alone; with both texts the proposal goes into the draft, and the draft holds both texts.

Rename, checked once in Chromium with a Playwright script that was run by hand, against both apps with the mock provider and a new database: the login page and the page titles show "Real Answer AI"; a tester sees the introduction of Adda and the speakers "You" and "Adda", and reads back their own message with both names in it; a clinician who opens the same conversation on the labeling page, on the review page and in the list sees "Assistant" and "[model name removed]" in place of both names; the models page and the safety page show an admin the name and version 2 of the system prompt.

The M1 to M5 browser checks, the keyboard check, the narrow-screen check, the two follow-up checks and the rename check were scripts run by hand. The end-to-end test in `e2e/` and the three design checks are the ones that stay in the repo.

## Left

From the rename (decisions F71 to F73): no model was called with the system prompt that names Adda, so no answer in which a model uses the name was seen; the repository, the address of the demo and the keys in the browser's storage keep the old short form.

From the follow-up (decisions F67 to F70): an admin cannot reword a text that a proposal already has; the list has no jump to a page by its number; without the Web Locks API two tabs of the demo can still overwrite each other's change; the check with two tabs ran in Chromium only.

From the design pass: the five checks that are met in part, and the rules that are not met (`docs/design-pass.md`, "Checks that are not met"). No clinician or tester has used the redesigned screens, and nobody has tested them with a screen reader.

Nothing from the plan. The final report for both repos is `docs/REPORT.md` in the backend repo (`ai4dappl-backend`). It lists what works, the test results, the known gaps and the decisions for the researchers.

### Audit and type tokens

See `docs/astra/01-audit.md` for the observed failures and `docs/astra/02-plan.md` for the order of changes. F74 covers the shared type and landmark checks.

F74 verification. At 32fb2f0 the 41 recorded states had no axe violations. No observed table or plot root lacked tabular figures. The first load grew from 183.123 to 183.171 KB gzipped. Lint, scan, 190 tests, one mock integration, demo build and the three design checks passed.

F76 follow-up. The unit test and tour state 47 check that the Save count retains its synthetic disclosure after redaction.

### Demo sources and downloads

F77 covers the demo line in table captions and beside counts. Results and Agreement distinguish the bundled records from edits in this browser. Results lists numeric safety grades by model. The demo marks the filename of each research or training export. Its records keep the existing format. The OpenAPI description of the records remains a separate change.

The demo tour checks the visible captions and a new download. Unit tests cover the source, the period and both bundled downloads. The test against the server checks that its Results page has no demo line.

F77 follow-up. The overview counts red-flag rule matches. The tour checks this unit in state 02 and the synthetic disclosure beside the draft count in state 71. It cancels the discard.

### Failure map on Agreement

F80 uses the paired cohort, displays all 20 codes and includes a text equivalent for each bar. Synthetic demo data. The fixture has six pairs. None qualifies for an interval. Tests use supplied limits separately. No study estimate was made.

A full-app Playwright check covers 20 per-panel source lines with the seed filter on and off.

### Export

F82 uses the D64 download contract. The summary changes with the filters. The research flow checks the keyboard edit link, taxonomy codes, linked reviewers and training exclusions. Exported text may contain identifying details. The source check cannot certify de-identification.

### Blind reading and access by role

F75 covers audit rows 01 and 11. Tests cover masking new uploads and ended chats, retaining the original text, the saved queue, six screens that handle refusals, and missing records. The Playwright walk now opens a masked upload in both views and checks direct visits as a Tester. No API or taxonomy definition changed.

### Patient chat and consent

F78 addresses audit rows 06 and 07. The static demo explains scripted replies and browser storage on both consent screens. The chat and consent link to U.S. emergency services. The demo tour covers training permission, withdrawal and return to the consent screen. The mock integration test checks the same permission changes without sending a message or calling a number.

### Annotated conversations

F79 covers audit row 12 on labeling and review. In the local synthetic demo, the keyboard script saved A3 under and B1 under-trusted on turn 2 of conversation 4. Each label had severity 2 and no rationale. All three runs persisted both labels after reload. The script used 29 keys each time. The median of 149.51, 186.42 and 139.03 ms was 149.51 ms. These times include Playwright overhead. No people took part.

The demo tour checks both labels on one turn in state 49 and one label on two turns in state 50. The component tests also cover whole-conversation labels, removal, failed saves, focus return and read-only review. Lint, type checking, the scan, 192 tests and the static build passed.

### Return to the list or queue

F85 addresses audit row 17. The browser keeps the previous position for one trip in the same tab. The link back keeps the current record identifiable after a reload. Demo tour state 57 checks that an uploaded conversation returns to the same filtered list, focused within one pixel of its earlier height. State 58 checks that review 8 receives focus in the saved section after leaving the waiting queue. Component tests cover filters and page together, reordered records, missing rows and invalid stored paths.

### Table context

F83 addresses audit 15. The viewport captures named `48-agreement-scrolled.png` compare Agreement with the A8 kappa cell centered vertically, at the right edge of the table. At 320px, 390px and the 720px zoom approximation, the visible row and column headings went from 0 of 2 to 2 of 2. At 768px both were visible before and after. The value was visible throughout. The full-page tour also checks this state as `48-agreement-context`.

The first F83 access check found six covered links during Shift+Tab. After aligning on focus, the check passed over 121 states at three widths, 2,771 controls and 2,803 stops.

### Restack on main

F86 to F88. The 12 branches that were held after the review stand on this branch in one order, each as one merge commit. Two defects of the combination are repaired: the return to a list position at narrow widths (F87) and labels that were lost when keys came with no pause (F88).

Checks on this branch, with the backend that holds both backend branches (agreement intervals and the export record) and the mock provider:

- `npm run lint`, `npm run scan` and `npm run build:demo` pass. The demo build checked 530 files for keys and a backend address.
- `npm test`: 249 tests in 18 files pass. Three are new (the label form).
- `npm run e2e`: 9 tests pass. Two are new (`e2e/keyboard-work.spec.ts`).
- `npm run contrast`: 126 states, 24 pairs of text and background. `npm run access`: 190 states at three widths, 4,326 controls and 3,336 stops of the Tab key. Both pass. Before F87 both stopped at the step "return to the filtered list".
- `npm run screenshots`: 252 images. The new state `72-label-refused-later` was looked at at 1440, 1024, 390 and 320px.

Measured on the static demo of this branch: axe 4.14.0 reports no violation in 62 states at 1440px. The first load of the login page uses 184.748 KB of gzipped scripts (183.123 KB on `main` at `48bf976`). A synthetic upload and an ended chat that carry the names Adda and Real Answer AI show neither name in the lists, the labeling views, the review queue and the review forms (0 matches for a clinician and for an admin). The 29 keys for two labels save both with no pause in 6 of 6 runs.

Not done here: no page was read by a clinician or a tester. The desk review in `docs/astra/audit/after/combined/rules.csv` still lists 35 failing judgments on the original states (rules 20, 29, 31, 32 and 34), and this branch does not change that count. The interval rule for kappa is the backend's and is unchanged.

### Navigation groups, labeling hints and Save in view

F89. Three changes from a desk review of `main` at `a9c2206`. No contract change.

- The admin sidebar shows four named groups (Collect, Label and review, Analyze, Settings). The overview no longer repeats the pages under "Go to".
- The labeling and review pages give the keys in one line and the choice of turns once: 62 words in four hints instead of 91 in five on the review form.
- On a screen at least 60rem wide and 40rem tall, "Save the review" and the save state stay in view at the lower edge of the rubric. Before, the button stood 3,106px down a page of 3,174px at 1440 by 900.
- The login page shows the three roles in one row.

Checks on this branch, with the backend at `437db28` and the mock provider:

- `npm run lint` passes. `npm test`: 253 tests in 18 files pass. Four are new: the groups of the admin navigation, a short navigation without groups, an overview without the list of pages, and the keys and the choice of turns explained once each.
- `npm run e2e`: 9 tests pass.
- `npm run build:demo` passes. `npm run contrast`: 126 states, 24 pairs of text and background, no change to `docs/design-contrast.md`. `npm run access`: 190 states at three widths, 4,293 controls and 3,270 stops of the Tab key. The 33 fewer controls are the 11 links of the removed list at three widths. Both pass.
- `npm run screenshots`: 252 images. The login, overview, labeling, review form and menu states were looked at at 1440, 1024, 390 and 320px. A script that was run by hand scrolled the review form 900px: the button stayed in view at 1440 by 900 and 1024 by 768, and stayed at the end of the form at 390 by 844.

Not done here: no admin or reviewer has used the changed screens.
