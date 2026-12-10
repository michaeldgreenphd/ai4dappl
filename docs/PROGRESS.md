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
- Design tokens, global styles and `docs/DESIGN.md`.
- Checks: ESLint, type check, the token check, the scan for keys and PHI patterns, and the production build guard for open login.
- Stand-in pages for `/review` and `/chat` until their milestones.

### M2. Upload and labeling
- Upload page in three steps: paste or choose a transcript (pasted text, JSON, CSV); check the preview that the backend parsed, with editable titles, speakers and text; resolve the PHI check and save. The findings of the PHI check are marked in the preview. The uploader redacts them or confirms that the text is synthetic or de-identified. A save that the backend blocks (409) shows the backend's findings.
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

### M5. Results, export and the end-to-end test
- Results page, "Where do the models fail?": failure labels by layer and category with a bar for the number of conversations; the directions on two-sided categories; failure labels and safety grades by model, with rotation models and uploader-reported names in separate groups; the red-flag hit rate in live chat with the limits of the check; the backend's method note. Seed conversations are left out unless the reader asks for them.
- Export page, "Which data do you want to export?": the form (research or training export, sources, reviewed only, seed conversations), the list of exports with a download link each, and whether the route for scripts is switched on.
- `e2e/research-flow.spec.ts`: one Playwright test for login, upload, labeling, review, results and export.

## Tested

65 component and script tests pass (`npm test`): the login form (fields, one button, role picker below the button, default role, chosen role, backend error message); the labeling view (conversation and taxonomy by layer, labels listed and marked on their turns, no model name in the page, a label on two turns with a direction, the backend's message when the direction is missing, a label on the whole conversation, at most two selected turns, removing a label); the chat (the stream reader, a conversation started on the first message, the emergency guidance above the answer with 911 and 988, the guidance kept when the model call fails, the backend's reason and the consent link when consent is missing, an ended conversation, no model name in the page); the consent form (cannot be sent before research use is ticked, sends the version and both choices, shows recorded choices); the chat page (consent screen and no message field before consent, the research tool line after it); the review form (the five grades and the labels of both layers, no model name in the page, the missing grades named and nothing sent, every grade sent with the better answer and the notes, a saved review opened with its grades, the backend's message on a refusal, the link to the next conversation, no form when the conversation has its reviews); the results page (layer totals and category counts, directions for two-sided categories only, rotation models and reported names in separate groups, safety grades as counts with a named bar, the red-flag hit rate with its limits, the seed toggle, the empty state); the export form and page (the kind and the filters sent, the download link, no file for an empty export, a failed export with its reason, the list of exports, the state of the route for scripts); the production build guard, the token check and the scan.

The end-to-end test passes (`npm run e2e`, 1 test). It ran twice: against apps that were already running, and from a cold start in which Playwright started both apps and the backend used a new database. It signs in as an admin, uploads a synthetic conversation, labels it (the backend refuses a two-sided category without a direction), reviews it as a clinician in a second browser session, opens the results page and downloads a research export and a training export. It checks that the labeling and review pages do not contain the model name, that the export contains the model, the labels with taxonomy version and direction, and the review, that the file contains no username, and that the training export leaves the conversation out because the upload did not allow training use.

Checked in a browser with Playwright scripts against the backend with the seed data, with no console errors apart from the expected 401, 403, 409 and 422 responses:
- M1: login, the overview, the role switch, sign out, and the redirects for a signed-out user and for a clinician who opens `/admin`.
- M2: an upload of two synthetic conversations with a phone number and an email address (both marked, the save blocked, redaction, save); labels on two turns with and without a direction; the conversation list filter; a proposal sent by a clinician, accepted and published by an admin, and the download of the new version. The page source of the labeling view did not contain the chatbot name that the upload gave.
- M3: a tester sees the consent screen first, and the backend answers 403 to a direct request without consent; after consent the answer arrives in pieces through the proxy; a message about chest pain shows the emergency guidance while the answer is still arriving and above it afterwards; the page source holds no model name, provider or model config id; a reload shows the same conversation; ending it and starting a new one works; a tester who opens `/admin/models` lands on `/chat`. An admin changes a weight and the shares follow; switching on a model whose key is not set on the server is refused with the backend's reason; with every model switched off the chat shows "The chat is not available right now"; a new system prompt version is saved and the earlier one stays readable.
- M4, with the synthetic demo reviews (`make seed-demo` in the backend): a clinician's queue lists the conversations that still need a review, red-flag hits first, with an ended live chat among the seed conversations; saving without grades names the missing grades; a label and a full review are saved; the link leads to the next conversation with an empty form; the saved review reopens with its five grades; a clinician who opens `/admin/agreement` lands on `/review`. An admin sees no figures without seed conversations, and the full tables with them.
- M5, with the demo reviews: the results page says that there is nothing to count without seed conversations and shows four tables with them, without horizontal scroll at a width of 1280 pixels; an export with seed conversations is created and its file downloads through the proxy with 24 lines. This check found one error that the component tests had missed (decision F31).

Keyboard check, run once after M5 as an admin on the login page and the 16 signed-in pages: a script pressed Tab through each page. Every visible control received focus, the focus order matched the order of the page, every focused control had a visible outline, and the login worked with the keyboard alone. The script did not complete every task with the keyboard, and nobody tested with a screen reader.

Narrow-screen check, run once after M5 at a width of 375 pixels: the login, consent, chat, labeling and review pages fit the screen. Six pages with tables scroll sideways at that width: the conversation list and the admin pages for taxonomy, models, agreement, results and export. They were left as they are, because the researchers work on a desktop screen; the backend's `docs/REPORT.md` lists this under known gaps.

The M1 to M5 browser checks, the keyboard check and the narrow-screen check were scripts run by hand. The end-to-end test in `e2e/` is the one that stays in the repo.

## Left

Nothing from the plan. The final report for both repos is `docs/REPORT.md` in the backend repo (`ai4dappl-backend`). It lists what works, the test results, the known gaps and the decisions for the researchers.
