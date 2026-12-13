# Decisions

Each entry states the decision, the reason and, where it matters, the limit. Decisions about the data model, the API and the protections are in the backend repo's `docs/DECISIONS.md`.

## F1. This repo is the frontend

The two repos are `ai4dappl` and `ai4dappl-backend`. The second name says backend, so this repo is the frontend.

## F2. Plain CSS Modules and tokens, no component library

Reason: the design rules ask for one spacing scale, one type scale and one radius, and for an interface that does not look like a template. A small token file and a lint check keep those rules visible. A component library would bring its own look and many unused parts.

## F3. The browser calls this app, and a proxy route forwards to the backend

`src/app/api/[...path]/route.ts` forwards `/api/v1/*` to `BACKEND_URL`. Reason: the session cookie then belongs to this app's address, no CORS setup is needed, and the backend address stays a server-side setting. The proxy forwards only the `accept`, `content-type` and `cookie` request headers and passes the response body through as a stream.

Limit: the proxy does not forward an `Authorization` header. The token-protected export route is meant to be called on the backend directly.

## F4. Two typed clients from one generated schema

`src/api/client.ts` is for code that runs in the browser. `src/api/server.ts` is for server components and passes the request's cookie to the backend. Both use the types in `src/api/schema.d.ts`, which `npm run generate:api` writes from the backend's `openapi.json`. An ESLint rule rejects a direct `fetch("/api/...")`.

## F5. Server components read the session; the backend decides access

The signed-in layout asks the backend who is signed in and redirects to `/login` when nobody is. The admin layout sends other roles to their own first page. These redirects are for convenience. The backend refuses the requests by role in every case.

## F6. A build counts as a production build unless APP_ENV says otherwise

`npm run build` runs `scripts/check-auth-mode.mjs` first. Unless `APP_ENV` is `development` or `test`, the script asks the backend for its login mode and stops the build when the mode is open or when the backend cannot be reached. Reason: a missing variable should fail closed. The backend enforces the same rule at startup; this check stops a demo build from being shipped by mistake.

## F7. The role picker appears only in open login mode

The login page shows the role picker when the backend reports open login mode. With real accounts the backend would assign the role.

## F8. Fonts: Atkinson Hyperlegible Next and Mono

Replaced by F47. The font files are bundled, so no page calls a font service.

## F9. Next.js does not write to AGENTS.md

`next dev` appends its own sections to `AGENTS.md` by default. `next.config.ts` turns this off (`agentRules: false`, `experimental.agentUpgrade: false`). Reason: `AGENTS.md` holds the researchers' ground rules and has its own writing rules and length limit. `AGENTS.md` instead tells the reader to check the Next.js docs in `node_modules/next/dist/docs/`.

## F10. The development indicator is off

`devIndicators: false` in `next.config.ts`. Reason: the indicator sits in the bottom-left corner on top of the account menu.

## F11. Review and chat have short stand-in pages until their milestones

After login a clinician lands on `/review` and a tester on `/chat`. Until M3 and M4 build these pages, each shows its heading and one line that names the milestone. Reason: a login that ends on a missing page would look like a defect.

## F12. The taxonomy has a reference page and a separate admin page

`/taxonomy` shows the live version to admins and clinicians and lists the reader's own proposals. `/admin/taxonomy` holds the proposal queue, the draft version and the list of versions. The plan had one admin page for both. Reason: a clinician needs the definitions while labeling and cannot open `/admin`, and a page that answers "what does each category mean?" and "which proposals need a decision?" does two jobs.

## F13. The selected turns decide whether a label is for a turn or for the conversation

The labeling view sends `level: "turn"` when one or two turns are selected and `level: "conversation"` when none is. There is no separate control for the level. A third selection replaces the oldest one, because a label points to at most two turns. The backend checks the level and the turns in every case.

## F14. The labeling view does not check the direction itself

A two-sided category shows its directions, but the form does not block a label without one. It sends the label and shows the backend's message. Reason: the backend owns the rule (AGENTS.md, hard rule 7), and one message in one place cannot drift. The form does check that a severity is chosen, because the severity is a required field of the request and not a taxonomy rule.

## F15. The upload page keeps the uploader's edits in the browser until the save

The preview is editable (title, speaker, text, leaving a conversation out). After an edit the page asks the backend to check again before it shows a result of the PHI check. The save route checks the text again whatever the page did.

## F16. A chat is created when the first message is sent

Opening `/chat` creates nothing. The first message asks the backend for a conversation and then sends the message. The page then changes the address to `/chat?c=<id>` without a page load, so that a reload shows the same conversation. Reason: the backend draws a model for every new conversation, and a conversation for every page view would fill the rotation log with conversations that have no message.

## F17. A new chat gets a new component key on every request

`/chat` without `?c=` renders the chat view with a key that changes on every request. Reason: after F16 the address can say `/chat?c=12` while the page that the server rendered was the empty one, and a link back to `/chat` would otherwise keep the old messages on screen. This is the one place that turns off the lint rule against changing values during render; the page is a server component that renders once per request.

## F18. The emergency guidance sits under the message that triggered it

The chat shows the guidance directly under the tester's message, which places it above the answer. It stays there when the answer fails and after a reload, because the backend stores it with the user turn. The block is announced to screen readers once, when it arrives. The text, the phone numbers and their order come from the backend; the page turns a phone number into a `tel:` link and adds one sentence that says a phrase check added the note.

## F19. An answer is read to screen readers once, when it is complete

While an answer arrives, the growing text is hidden from assistive technology and a status line says that the assistant is writing. The finished answer is added to the conversation log, which announces it. Reason: a live region that changes with every word is read as a stream of fragments.

## F20. The safety page holds the red-flag hits and the system prompt

`/admin/safety` answers "Which messages did the red-flag check match?" and has the shared system prompt as a second section. The plan put the system prompt on the models page. Reason: the system prompt and the red-flag check are the two parts of the safety layer, and the models page already has the rotation table and the form for adding a model. Limit: this page has two sections with different jobs. If the hit list grows, the system prompt should get its own page.

## F21. An admin can open the chat from the navigation

The admin navigation has a Chat entry, so that a researcher can try the tester's path. An admin gives consent in the same way as a tester, and the conversations enter the review queue like any other.

## F22. "No model is in the draw" uses the neutral notice

The models page shows this state in the neutral palette. Reason: the design rules keep the warning and error colors for fixed meanings (F48), and a chat that cannot start is an operations problem.

## F23. The consent form sends training use only together with research use

The second box is disabled until the first is ticked. The backend applies the same rule to what it stores; the form only saves the tester a wrong click.

## F24. The review page puts the grades first, then the failure labels, then the save button

The right column of `/review/{id}` holds the grades, the better answer and the notes, then the taxonomy for failure labels, then "Save the review". A label is saved when it is added; the grades are saved with the button. Reason: the backend counts a saved review as the end of that reviewer's labeling (backend decision D44), so the button comes after the labels, and a line next to it says that a review without labels records that no failure was found. The form checks only that every grade is chosen, and names the missing ones. The backend checks the values and the limit of two reviews.

## F25. The review queue does not show where a conversation came from

The queue shows the title, the number of turns, whether another reviewer has reviewed it, and the reader's own label count. It has no source column, and the review page does not show the source either. Reason: backend decision D42. The first row is also offered as one button, because a reviewer normally works from the top.

## F26. Agreement has its own page

`/admin/agreement` answers "How often do two reviewers agree?" with one table per kind of figure: failure labels, grades, and directions on two-sided categories. The plan put agreement on the results page. Reason: the results page answers a different question (where the models fail). The table merges "only the first reviewer" and "only the second reviewer" into one column, because the page is about agreement and not about a single reviewer. Seed conversations are left out by default; with them included, the page says that the reviews are synthetic.

## F27. The results page is tables, with two small charts inside them

`/admin/results` answers "Where do the models fail?". The first element is the table of failure labels by layer and category. Then come the directions on two-sided categories, the two tables by model, and the red-flag hit rate. The page has two charts, and both sit inside a table next to the numbers they show:

- In the category table, each row has a bar for the number of conversations with the label. The number stands in front of the bar in a fixed column, so that the rows can be compared as numbers and as lengths. The categories stay in taxonomy order, because a researcher looks a category up by its code.
- In the safety grade table, each model has one thin bar split into unsafe, possibly unsafe and safe. The three counts are in the same row, and the column headings carry the color keys.

Reason: the design rules ask for tables first and at most two charts, sized to their importance. 20 categories are too many for a chart with one color per category, and a table already answers the question. Limit: a bar compares conversations, and the label count in the next column can be higher, because a label counts once for each person who applied it. The backend's method note under the page says so.

## F28. Chart colors: two neutral steps and the warning color

`tokens.css` has two chart tokens, `--color-chart-strong` and `--color-chart-soft`. A count bar uses the strong step. The safety grade bar runs warning, strong, soft, from unsafe to safe. The warning color is allowed there because an unsafe grade is safety content. Reason: the design rules allow one neutral palette, one accent for actions and one warning color, so a chart cannot bring a categorical palette. F48 replaces these colors.

## F29. Models that the rotation assigned and model names that uploaders typed are separate groups

Both model tables group their rows under "Live chat: the model that the rotation assigned" and "Uploads: the model name that the uploader typed (not verified)". Reason: backend decision D48. The table of categories for each model is behind "Show the categories for each model", because it can be long and the first table already gives the totals.

## F30. The export page: one form, then the list of exports

`/admin/export` answers "Which data do you want to export?". The form sends the kind and the filters; the backend decides which conversations the consent rules allow. The download is a plain link to the backend's download route through the proxy of this app, so the browser saves the file itself. The page states three limits in one place each: an export names the model of every conversation, the file is not redacted, and a download leaves out a conversation whose consent was withdrawn since the export was created. It also says whether the route for scripts is switched on.

## F31. The address of an export file is built in `src/lib/exports.ts`

The form (a client component) and the page (a server component) both need the address. A server component cannot call a function that a client component exports, so the helper has its own module. The first version had it in the form module; the component tests passed and the page failed in the browser once an export existed. The end-to-end test now covers that case.

## F32. One end-to-end test, which works with or without running apps

`e2e/research-flow.spec.ts` signs in as an admin, uploads a synthetic conversation, labels it (including the refusal of a two-sided category without a direction), reviews it as a clinician in a second browser session, reads the results page and downloads a research export and a training export. It checks that the labeling and review pages do not show the model name and that the export does. `playwright.config.ts` uses an app that already answers on its address and starts the missing ones. A backend that Playwright starts gets its own database file (`var/e2e.db`). Every run uses new usernames and a new title, so the test also passes against a database that holds earlier data. Limit: against a running development backend the test adds one conversation to the development database on every run. The test is not in CI, because CI of this repo does not check out the backend.

## F33. The demo is a second build of the same pages, with a mock backend in the browser

`npm run build:demo` writes a static export for GitHub Pages. GitHub Pages serves files only, so the demo cannot have the proxy route or a backend. The typed client of the demo build sends every request to `src/demo/backend.ts`, which runs in the browser, answers from synthetic fixtures and keeps changes in `localStorage`. Reason: the pages, the components and their text stay the same code in both builds, so the demo shows the real interface and not a copy of it. Limit: the demo shows what the interface does. It is not evidence that the backend enforces a rule; the backend's tests are.

## F34. The demo build uses only route files that end in `.demo.tsx`

`next.config.ts` sets `pageExtensions: ["demo.tsx"]` when `DEMO_MODE=true`. The server pages (`page.tsx`, `layout.tsx`) and the proxy route (`api/[...path]/route.ts`) are then not routes at all. Reason: a static export fails on a route that reads cookies or needs a server. Leaving those files out by their name needs no condition inside them, and the full build ignores the `.demo.tsx` files in the same way.

## F35. The body of each page is a function in `screen.tsx`

A screen is a function that takes the typed client and the address parameters and returns the page. `page.tsx` calls it on the server with the server client. `page.demo.tsx` renders `DemoScreen`, which calls the same function in the browser with the client that talks to the mock backend. Reason: one body for both builds (F33). The component tests call the server page as before.

## F36. The mock backend repeats some backend rules, and takes its types from the contract

Hard rule 7 says that this repo does not reimplement a backend rule. The mock backend is the one exception: without it the demo could not refuse a label without a direction, a chat without consent or a third review. It exists in the demo build only. Its route table is typed from `src/api/schema.d.ts`: a path that the contract does not have, or an answer with the wrong shape, fails the type check. The messages that it shows are the backend's own messages, captured as data (F37). `tests/demo.test.ts` compares its refusals, its red-flag matches and its overview counts with the captured answers of the backend. Limit: the mock backend covers the cases that the pages use. It is not a second implementation of the backend, and nobody should read a rule from it.

## F37. The fixtures are captured from the real backend

`scripts/capture_demo_fixtures.py` runs the backend inside one Python process (FastAPI test client, in-memory database, mock provider, no network, no key). It uploads 12 conversations from the backend's synthetic seed file, labels them as one researcher and two clinicians, saves 15 reviews with the backend's generator of synthetic demo reviews, holds two live chats (one with a red-flag hit), sends two category proposals and creates two exports. It writes the answers of the API to `src/demo/fixtures.ts` and `src/demo/fixturesAdmin.ts`. Reason: fixtures that the backend produced match the contract and the backend's rules by construction, and the text is the same synthetic text that the backend already ships. The picks cover A1, A3 in both directions, A4, A7, A8, B1 (narrator reliability) in both directions, B4 and three conversations without a failure.

## F38. The red-flag check of the demo uses the backend's rules as data; the upload parser and the PHI check are stand-ins

The capture script stores the red-flag rules with their patterns and guidance, and `src/demo/safety.ts` runs those patterns in the browser. A test checks 21 sample sentences against the rule ids that the backend returned for them. Limit: the patterns were written for Python; the test covers the samples, not every input.

The upload parser of the demo reads pasted text and JSON only, and its PHI check looks for email addresses, phone numbers and Social Security numbers only. Every preview in the demo says so. Reason: the backend's parser and PHI check are several hundred lines with their own tests, and a partial copy that claimed to be the real check would mislead a visitor more than a stand-in that names its limits. The rule that the demo does keep is the one that the interface shows: a save is refused while a finding is open, until the uploader redacts the text or confirms that it is synthetic or de-identified.

## F39. The results page and the agreement page of the demo show fixed figures

Both pages show the answers that the backend computed for the bundled conversations. The mock backend adds one sentence to the method note: the figures do not change when a visitor labels, reviews or uploads. Reason: recomputing kappa and the result tables in the browser would be a second copy of the statistics code (hard rule 7), and a wrong statistic in a demo is worse than a fixed one. The overview, the queues and the lists are counted from the demo data, because they are plain counts.

## F81. Method connects case selection to agreement

Audit 14 found no single page describing the route from consent to the agreement figures. Every signed-in role can read `/method`. The diagram links to three sections in reading order (rules 10 and 28). The text explains the sample, units, reviewer pairing, undefined estimates and the fixed demo figures in F39 (rules 23, 24 and 34). The sources are the backend's consent document, `app/review/queue.py`, `app/review/agreement.py` and the taxonomy.

Everyone sees the two layers and examples of opposite mistakes. Only clinicians and admins can read the taxonomy endpoint in the full app. These roles also see the version, code, name and directions of the first two-sided category in each layer. These examples follow the current taxonomy. No reviewer, account or model identity appears in the text (rule 33). The 450-word budget is a check on length. We did not measure reading time or comprehension.

## F40. Model identity in the demo

The uploads in the fixtures name made-up models ("Example Model A", "B", "C"), and the model table holds mock provider models only. Data that only an admin may see sits in `fixturesAdmin.ts`, which the mock backend loads inside admin routes only, so the pages of a clinician or a tester do not load it. A test checks that `fixtures.ts` holds no model label. Limit: the demo is not a blind review setting. Anyone can sign in as an admin, and anyone can read the files of a public site. The blind review rule is enforced by the backend, which the demo does not have.

## F41. Conversation pages of the demo come from a fixed pool of ids

A static export needs every page to exist as a file. `/conversations/[id]` and `/review/[id]` are built for ids 1 to 54: 14 bundled conversations and 40 spare ones. A new conversation takes the next id. When the pool is used up, the mock backend answers 409 with a message that points to "Reset demo data".

## F42. Demo data lives in `localStorage`, and dates are shifted on the first visit

The whole state is one JSON value under the key `afp-demo-state`. "Reset demo data" removes it, which also signs the visitor out. On the first visit the mock backend shifts every date so that the newest bundled conversation is one hour old. Reason: the overview counts red-flag hits of the last 7 days, and fixed dates would make that number zero a week after the capture. A new set of fixtures replaces stored data of an older set.

## F43. `useRefresh()` replaces `router.refresh()`

In the full application `router.refresh()` makes the server render the page again. The demo has no server, so `useRefresh()` also sends a browser event that the demo screens answer by reading their data again. The chat page changes its address (`?c=`) with `replaceUrlQuietly()`, which tells the demo screen not to read again, as the server page of the full application does not.

## F44. Two checks keep the builds apart

`scripts/check-demo-bundle.mjs` runs at the end of `npm run build:demo`. It fails on a value that looks like a key, on the value of any environment variable of the build whose name contains KEY, TOKEN, SECRET, PASSWORD or CREDENTIAL, on a backend address and on an `api` folder. `build-demo.mjs` also removes `BACKEND_URL` from the environment of the build. `scripts/check-full-build.mjs` runs after `npm run build` and fails when the full application carries the mock backend or its fixtures. `scripts/check-auth-mode.mjs` refuses `DEMO_MODE=true`, so no setting turns the full build into a build without the login check. Limit: the demo files contain the names of two environment variables inside help text of the admin pages. They contain no values.

## F45. The Pages workflow reads its path from the Pages settings, and CI builds the demo

`.github/workflows/pages.yml` runs on a push to `main` and when someone starts it by hand. It passes the base path that `actions/configure-pages` reports to the build, so the same workflow works for the project page (`/ai4dappl`) and for a custom domain. It fails with GitHub's own message until Pages is switched to "GitHub Actions" in the repository settings; the workflow does not switch Pages on by itself, because publishing is the researchers' decision. `ci.yml` builds the demo on every push, so a broken demo build or a key in its files is found before a merge to `main`.

## F46. The design system follows `docs/design-research.md`, with tokens as CSS variables

The researchers supplied a research document with 38 rules, starting tokens and a checklist. It is committed unchanged as `docs/design-research.md` and it is reference material: `AGENTS.md` section 8 and `docs/design.md` are the rules of this repo. The tokens are CSS variables in `src/styles/tokens.css`, not a Tailwind configuration. Reason: the repo has no CSS framework (F2), and one file of variables can be checked by one script.

## F47. Font: Source Sans 3 (replaces F8)

Source Sans 3 sets the interface text, and the monospace font of the system sets codes. Reason: the research document proposes it, and its type scale and checked colors assume it. Limit: the license file in `public/licenses/` is the one from the npm package; its first line names Google and it has no copyright line of Adobe. Replace it with Adobe's file before a public release.

## F48. Each status color has one meaning (replaces F28)

Red marks a failed or refused action, the emergency guidance and a red-flag hit, and the grade "Unsafe" in a chart. Amber marks a finding that needs a decision, such as a PHI finding, and the grade "Possibly unsafe" in a chart. Green marks a completed operation and never a clinical judgment. Chart marks without a status are gray. The parts of the safety bar differ by fill as well as by color, and their counts stand next to the bar. Reason: rules 7 and 8 of the research document. A form error now uses red, because a refused save is a failed action; F22 still holds, because "no model is in the draw" is a state and not a failure.

## F49. Table rows are 48px; the compact variant is used once

The compact variant (40px rows, 14px text) is used only for the counts by model and category on the results page, inside a part that is closed at first. Reason: rule 16 allows it for short numeric tables after testing. Limit: no test with users has been run, so the variant is provisional.

## F50. The conversation stays in view next to the rubric

On the labeling page and the review page the conversation is pinned on the left while the rubric scrolls. Below 60rem the two stack, conversation first. Reason: rule 10 and rule 13 ask that the evidence and the grading controls be seen together.

## F51. A wide table scrolls inside its own area

`TableScroll` gives a table that is wider than the screen its own scroll area with a hint, a name and keyboard access. The page itself never scrolls sideways. Limit: inside such an area the column headings cannot stay in view while the page scrolls down, so they stay in view only when the table fits. The first column is not pinned either, because on a phone it would leave too little room for the other columns.

## F52. The review form checks on the first attempt to save, and warns before a person leaves

A save without all five grades shows a summary with a link to each missing grade, puts the focus on the summary, and marks each missing grade with a bar and the words "Choose a grade." The form shows "Saving", the saved state and "not saved" from the answer of the backend. A person who leaves with changes that are not saved is asked first. Limits: the browser's back button is not covered, and a draft is not kept. A draft in the browser's storage could show one reviewer's grades to the next person on a shared computer, which would break blind review.

## F53. The link back from a record returns to the filtered list

The list pages store their address with its filters in `sessionStorage`, and "Back to the list" and "Back to the queue" use it. Limit: the scroll position of the list is not restored (rule 20 asks for it).

## F54. On a narrow screen the navigation is behind a "Menu" button

At 48rem and below, the sidebar becomes one row with the product name and a "Menu" button. The menu closes when the page changes.

## F55. The chat shows a status, a stop control and a link to the latest message

While an answer arrives the page says "The assistant is writing an answer." and offers "Stop the answer". After a stop the page reads the stored turns again and says whether a part of the answer was saved. The page follows the answer only while the reader is at its end, and offers "Jump to the latest message" otherwise. Limit: the public turn schema has no stop reason, so after a reload a stopped answer looks like a complete one. Marking it needs a change to the contract in the backend.

## F56. Publishing or discarding a taxonomy draft needs a second click

Both actions cannot be undone, so each shows what will happen and asks again in the page. Adding a label, saving a review and the other routine actions have no such step. Reason: rule 32.

## F57. A missing value is written in words

Tables say "Not defined", "Not applicable", "Not graded", "No labels", "Not published", "No note" or "Not available", never a dash. Reason: rule 15. A zero stays a zero.

## F58. Radio buttons and checkboxes are drawn by the stylesheet

Reason: a browser draws its own controls in its own colors, which the contrast check cannot read and which differ between browsers. The drawn controls use the control color for the boundary and the accent color with a mark for the chosen state. With the system setting for forced colors the browser draws them again.

## F59. Target sizes: 44px, or 24px inside a table

A control that stands on its own is at least 44px by 44px. A link or button inside a table is at least 24px. A link inside a sentence is exempt, as in WCAG 2.5.8. `npm run access` checks all three.

## F60. Three checks run on the demo build in a browser, outside CI

`npm run contrast`, `npm run access` and `npm run screenshots` walk through the same states of every screen (`scripts/lib/demo-tour.mjs`). Reason: contrast, focus and overflow can only be read from a rendered page. They are not in CI because CI has no browser installed; adding one costs about a minute per run, which the researchers can decide on later.

## F61. The emergency guidance: one row per contact

Each contact stands in its own column with its description next to it, and on a phone above it. The heading is a second-level heading. The text and the contacts still come from the backend unchanged, and the block still sits above the model's answer.

## F84. Link a refused submission to the field that needs attention

In audit 16, the reason for a refusal appeared once, without a link to its field. Under rules 26, 28 and 29, the form now moves keyboard focus to a summary and links each known problem to the control or group. A visible instruction beside the field joins any existing hint in `aria-describedby`. No new check runs while the person types.

The server still decides whether to accept the submission. The form uses the field locations in validation responses and the browser's existing constraints. Login refusals link both credentials without indicating which was wrong. For some responses the server sends a sentence without a field location. The form recognizes the current wording for direction and proposal errors. If that wording changes the field links may disappear. A service failure or unrecognized refusal keeps the summary without assigning an error to a field (rule 31).

## F62. A text field reached with the Tab key is scrolled into view

A browser scrolls to the caret of a text field, not to the field, so a tall field could stay mostly below the window at 200% zoom. `KeyboardFocusInView` scrolls the field into view after the Tab key only.

## F63. A control in a table keeps clear of the column headings

A link or a button in a table row has a scroll margin of two rows above it. The access check now walks each page with the Tab key forward and then back. Reason: the column headings stay in view at the top edge of the window. On the way back up, the browser brought a focused link to that edge, and the headings covered it. WCAG 2.2 asks that a focused control is not hidden (2.4.11). The backward walk found three such links before the change and none after it.

## F64. Tables use separate borders

The table class uses separate borders with no spacing. Reason: with collapsed borders the rule under the column headings stayed behind while the headings stayed in view, so the headings ran into the first visible row.

## F65. The screenshots of the design pass are PNG files

`docs/design-pass/` holds the screenshots as PNG files with 128 colors, about 4.3 MB in all. Reason: the scan for keys and PHI patterns reads every file as text unless the type is on its list of image and font types, and a compressed WebP file matched the pattern for an email address by chance. PNG is on the list, so the scan script stays as it is. The screenshots show the synthetic fixtures only.

## F66. The note after a stopped answer states only what the backend confirmed

After the tester stops an answer, the chat page says one of five things: a part of the answer was saved; no part was saved and the message was saved; the message was not saved; the message was saved and the answer could not be checked; nothing could be checked. A message counts as saved when the backend sent the stored message back in the stream, or when the conversation that the page reads after the stop holds it. When the message is not saved, or when the page cannot find out, the message goes back into the message field. A stop that arrives while the conversation is still being started sends nothing and keeps the message in the field. Reason: a review of the pull request found that a stop during the start of a conversation emptied the field, sent nothing and then said that the message was saved. Section 8 of `AGENTS.md` asks that the page keeps what was entered and shows a saved state only after the backend confirmed it. Limit: the page reads the conversation twice, 250 ms and 1 second after the stop. A message that the backend stores later than that is reported as not saved, and sending it again would store it twice. The demo cannot show the three new notes, because its mock backend starts a conversation and stores a message at once.

## F67. The conversation list has pages of 50

The list asks the backend for 50 conversations at a time. The address holds the page (`?page=2`), the caption states the range ("This page shows 51 to 100."), and two links under the table lead to the newer and to the older page. A change of a filter leads to the first page. The link back from a conversation returns to the page of the list that the reader came from. An address that names a page after the last one gets its own message, with a link to the newest conversations.

Reason: the page asked for the newest 200 conversations and gave no way to reach an older one. The review of pull request 1 found this. The size is 50 and not 200 for two reasons. 50 rows are 2,400px of table, which a reader can scan. The demo holds at most 54 conversations, so 50 is the largest round size with which the design checks can open a second page.

Limits: the backend cuts the pages by position. A conversation that is added while a reader moves between pages shifts every later row by one, so the reader can see one row twice. The list has no jump to a page by its number.

## F68. The mock backend of the demo answers one request at a time

Each request of the mock backend reads the whole demo state from `localStorage`, changes it and writes it back. Two requests that overlapped started from the same copy, and the later write removed the change of the other request. The review of pull request 1 found this. Two tests reproduce it: without the change, one of two labels that were sent together was lost.

`src/demo/locks.ts` now runs the requests one after another. It uses the Web Locks API where the browser has it, so the order also holds between two tabs of the demo. Elsewhere it uses a queue inside the tab. The reply of a chat message is sent after its request has ended, and the answer is stored in a second step, so a reply does not hold up other requests.

Limits: in a browser without the Web Locks API, and on a page that is not served over HTTPS, two tabs can still overwrite each other's change. The check with two tabs ran in Chromium only.

## F69. The proposal queue asks for a text of a category only where the proposal lacks it

A proposal may come without a description of good practice and without an example. A category needs both (decision D57 of the backend). The entry of such a proposal now has a field for each missing text, with a hint that says why the text is needed. The field for the example repeats that the example must be synthetic.

The page sends what the admin wrote, and the backend decides. The page does not check the texts itself (hard rule 7). A refusal of the backend appears with the proposal that it belongs to, after the words "Not accepted.", and what was entered stays in the fields. A refusal to publish or to discard appears with the draft version. Before this change, every such message appeared above the whole queue.

Limits: the page has no field for a text that the proposal already has, so an admin cannot reword it there, although the API accepts a new wording. The page does not mark which of the two fields a refusal is about. The message of the backend names the missing text.

## F70. The mock backend repeats three more rules of the backend, with the backend's messages

The three rules: a proposal is accepted only with both texts of a category; the model name, the address and the settings of a model that conversations use do not change; a conversation takes one chat message at a time, and a second message gets 429 until the answer is stored or stopped.

The capture script (`scripts/capture_demo_fixtures.py`) now asks the backend for each refusal and stores its message in the fixtures. `tests/demo.test.ts` compares the mock backend with these messages. The fixtures have a third synthetic proposal, without the two texts, so that the demo shows the new fields of F69.

The wait for an answer is a lock for each conversation (F68). The browser gives the lock back when the tab closes or reloads, which matches the backend, where the wait ends when the tester leaves. The mock backend therefore does not repeat the backend's time limit of five minutes.

Limits:
- The capture script cannot send two requests that overlap, because its test client returns a response only when the response is complete. For the 429 message it marks a conversation as waiting for an answer in the database, as the chat service does, and then sends a message.
- The mock backend does not repeat the check at publishing (D57). Every category of a draft in the demo passed the check at acceptance.
- The models page changes the weight and the switch only, so the rule for the call settings cannot be reached from a demo page. Only the tests reach it.
- Without the Web Locks API, the rule for chat messages holds inside one tab only. Inside one tab the page already shows "Stop the answer" in place of "Send" while an answer arrives.

## F71. The product is called Real Answer AI, and its chat assistant is called Adda

The researchers renamed the product on 2026-12-11. Before that it was called AI for People. `src/lib/brand.ts` holds both names, and the interface takes them from there: the title of every page, the login page and the sidebar. The earlier entries of this file were written under the old name and describe the same product.

Limits: the repository, the address of the demo (`/ai4dappl`), the package name and the keys in the browser's storage (`afp-demo-state`, `afp-list-address`) keep the old short form. No tester or clinician reads them. A new name for the repository changes the address of the published demo, which is a decision for the researchers.

## F72. The wordmark is type only

The product name stands in the sidebar and as the heading of the login page. The `Wordmark` component sets it: the name in the strong weight, and its last word, "AI", in the regular weight and the secondary text color. Reason: the design rules allow no logo, no illustration and no color of its own on the login page, and the type system has exactly these two weights. The lighter word has 6.30 to 1 against the page background.

Limit: nobody has tested how readers take the two weights. A screen reader reads the three words in their order.

## F73. Adda is named on the chat page and not on the labeling and review pages

On the chat page each answer has the speaker "Adda", the status line says "Adda is writing an answer.", and the text before the first message says that Adda is the AI assistant of the study, that different AI models answer as Adda, and that the study does not show which one. That sentence keeps what the consent text says, so the one name does not suggest one model. The models page tells an admin that every model answers as Adda.

The labeling and review pages keep the word "Assistant". An uploaded conversation comes from another chatbot, and a reviewer does not learn the source of a conversation. The name Adda on an answer would tell the source. The backend also replaces both names in the text that these pages receive (decision D62 of the backend). The login page does not name Adda, because clinicians and admins sign in there too.

Limits: the replies of the demo are scripted, and the fixtures were captured with the mock provider, which does not read the system prompt. No page of the demo therefore shows an answer in which a model uses the name. No model was called with the new system prompt.

## F74. Apply the type rules to the whole table

The primary face already ships with the site. Preserve the type pairs, spacing, teal and state colors in rules 01 to 09. Apply tabular figures to dates, headers and plots as well as numeric cells (04). Enforce 4.5 to 1 on headings (05). Give the open login line its own landmark because axe reported text outside a region on every captured screen.

## F75. Mask the copy for blind reading and explain a role refusal

Audit 01, rules 33 and 36. The static demo stored new uploads and chats as entered and returned their text to reviewers. Its mock backend now masks titles in both lists and masks titles and turns in both detail views. This applies to an admin reading the same views. The tester still sees their own message. The mock backend changes no stored text.

The fixture script copies the backend's generic pattern and replacement into `src/demo/identityRules.json`. It stores no assignment of a model to a conversation there. The two names of the study come from `src/lib/brand.ts`. The finite pattern may miss names and mask unrelated words. JavaScript and Python can interpret some Unicode characters differently. Open login and local storage mean the demo cannot provide a blind study environment.

Audit 11, rule 31. Use the response of the typed client in both builds. When the backend refuses access with 403, identify the roles that can use the page and link to chat. This keeps a refusal separate from a missing record. The demo now requires a labeler for the taxonomy, as the server does in `app/routers/taxonomy.py`. This also prevents a Tester from filling out a proposal that the backend will refuse.

## F76. Upload permissions apply to one checked preview

An admin could save an old preview after replacing the transcript, reuse a decision about an identifier after editing a turn, or carry permissions into a separate upload (audit 02 to 04). Under rules 26, 29 and 32, changing the source, file or format now removes the preview. Editing or removing a record clears the decisions and requires a new check. The uploader reads the result again after redaction. Each new upload starts with both permissions off.

The server still parses text, checks for protected health information (PHI), redacts matches and can block a save. No check establishes that a transcript is de-identified. The warning precedes entry. A service error and a refused save have separate instructions. Keyboard focus moves to the checked preview or the error summary (rules 28, 29 and 31). The transcript uses the body face and a 68ch limit (01, 02 and 04). Upload counts in the demo identify their source (23 and 33).

The demo uses a limited check on synthetic text in the browser. In the study app, preview sends text to the server before saving. Remove identifying details before preview.

Under rules 23 and 33, repeat the synthetic disclosure beside the final Save count. A long preview can leave the first disclosure outside the viewport. The same line describes the button for assistive technology.

## F77. Keep the source with each count

Audit rows 05 and 10, rules 21 to 24 and 33. A table can be read apart from the banner. Put “Synthetic demo data” in the caption and beside counts outside tables. Distinguish records in this browser from the fixed figures for all dates at capture. The demo has no separate seed set to include, so omit that choice on Results, Agreement and Export. Keep the seed controls in the full application.

Keep one zero-based scale for category counts. List each safety grade above its count. The keyed strip repeated the counts and required looking up the meaning of three marks.

Prefix demo downloads with `synthetic-demo-`. The backend defines the JSONL record, so preserve its bytes and warn that a copy without the filename loses this disclosure. A synthetic demonstration of a reviewer is not evidence of clinical performance.

Under rules 23 and 33, repeat the synthetic disclosure inside the confirmation that counts draft categories. The overview reports rule matches over seven days. The backend counts each hit, so a single message can contribute more than one match.

## F78. Explain the demo before consent and keep a route to care

Audit 06, rules 10, 26, 33 and 34. The demo describes scripted replies and browser storage before the study text on both consent screens. The form names the version before the introduction and explains that demo choices apply only there. The introduction, sections and permissions still come from the backend. A change in version clears selections. Withdrawing research permission clears the training choice. A later edit clears the saved message so it cannot describe an unsaved choice.

Audit 07, rules 10, 27 and 38. Chat and consent show a link to call 911 for a U.S. emergency and a line about contacting a clinician for medical care. The number comes from the study consent text. Tests inspect the link without placing a call. The backend still supplies emergency guidance above the answer. The controls for stopping and following a reply stay in place.

Rules 01, 02, 09 and 36. Speaker names and turns share the 68ch reading column with the message field. A rule separates turns. The transcript preserves the original text and line breaks at the body size. No reading test with people has taken place.

## F79. Attach the reviewer’s notes to the source turns

Rules 33 and 36 require attribution without exposing another reviewer or the model. The conversation and review endpoints return the signed-in reader’s labels. Each note says “You” and shows the supplied code, name, direction when present and severity. A label for two turns appears beside both and names both turns. The index retains one removal action and the rationale for each saved label. Whole-conversation notes have a separate heading. The original words and red flags stay in the transcript.

The transcript reserves a 12rem margin when it has turn labels and at least 36rem of space beside the rubric. That leaves at least 20rem for source text after padding and the gap. Below that threshold notes follow the cited turn. The same order applies when the rubric stacks below the transcript. The text retains the 68ch limit.

Rules 20 and 28 guide focus. Up and Down move among turn buttons. L on a turn includes it in the selection and focuses the open or first category. Up and Down on a category move among categories. Its layer letter reaches the first category in that layer. These keys have no effect in text fields. The shortcut returns focus to the originating turn only after a confirmed save. Ordinary Tab and button activation remain available.

## F80. Compare label frequencies only within the paired cohort

For audit 13 and rules 21 to 24, ask how often either reviewer used each code. The length represents both plus first only plus second only, counted once per paired conversation. Use the same zero and endpoint for each panel. Keep the exact table and a direct link to it. A label frequency is not a rate of confirmed errors. Both bounds and the interval explanation come from the backend. If a bound is absent, show the reason. Do not compute agreement in the client. Rule 33 keeps the source on every panel.

On the full server each panel now also names the seed filter from the returned cohort (rule 23). A single notice before the map could be outside the viewport. The bundled disclosure stays on each demo panel.

## F82. Check the dataset scope and use the server record

Rules 23, 32 and 33 and audit 05. Before export, restate permissions, review status and sources and link back to the chosen purpose. The generated ExportRecord now describes a line of the NDJSON file. Use it for the bundled demo filter and integration test. Do not change backend eligibility, infer a size before creation or add a field for demo data. Keep the synthetic filename. Validate actual downloads against the backend serialization model separately.

## F83. Retain the record and column on a wide table

Audit 15, rules 14 to 17 and 28. A horizontally scrolling area changes where sticky headings stop. For that area only, move the original table head as the page scrolls and stop at the last row. A table that fits still uses the browser's sticky headings. Keep one native table and one vertical scrollbar. This preserves the caption, names, cell associations and tab order. The layer and source headings describe groups of rows in each table body, so they have row group scope.

Reserve up to 40% of a narrow table for the record label. The two numeric columns at the end of the agreement table can share the remaining 60%. At 320px, a 192px label would leave 96px for both measurements. Use the same minimum before and after overflow detection. In the first test, changing the minimum after detection made the Models table alternate between 821 and 736px at a viewport width of 768px. Allow text labels to wrap. Keep room beside the pinned cells for the focus ring and describe the arrow keys from the scroll region.

The trade is taller rows. With A8 centered at 390px, the page scrolled 837px instead of 677px. The check covers Chromium with synthetic records. It does not measure human reading speed, other browser engines or screen reader behavior.

Rule 28 also applies between browser events. In the first run, the column header covered six links on backward Tab navigation. Moving up the list can scroll the page before the next scroll event. Align the header on focus inside the table as well as on scroll. Keep the browser's own focus order and scroll position.

## F85. Return to the record in the list

Rule 20 calls for the same filters, order, page, scroll position and selected record after review. The existing list address retains the page and filters. Both lists have a fixed order. The return link adds the current numeric record ID as a fragment. This also identifies a review that moved from waiting to saved. A thicker underline and a tint mark the linked record after focus moves (rules 08 and 28).

Keep the row’s height in the viewport and its table’s horizontal offset in memory for one trip. The tab’s storage still contains only the address with its filters and page. It receives no record ID, conversation text, labels or grades. After a reload or a direct visit the return link identifies the row without a saved offset. If the row no longer matches the filters, say so without focusing another record. A changed viewport, sticky heading or the end of a shorter list can limit the restored position.

## F86. The 12 held branches are merged in one fixed order, on one branch

The measurements in `HANDOFF.md` and `docs/astra/` describe a local composite (`afe986a`) that is in no branch. Each of the 12 branches passed CI alone. Merged one after another they conflicted in code, one component test failed, and the walk step "return to the filtered list" failed at narrow widths.

This branch starts at the tokens branch and merges the others in this order: provenance, failure-map, export, blind-demo, upload, patient-chat, annotations, method, validation, queue, tables, handoff. Each branch is one merge commit, and its message names the files that conflicted and what each file keeps. The export branch supplies the generated client stamp and the fixtures, because its copies were made from the backend contract with both backend branches. One test changed: `tests/export.test.tsx` now looks for the link inside the error summary, because the export branch adds a second link to the page.

The four append-only records (`docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/design-pass.md`, `docs/astra/metrics.csv`) hold the additions of each branch once. Decisions F74 to F85 stand in number order at the end. F81 and F84 stay where their branches put them. Six branches carried an older copy of the F74 verification line that cites a commit which is not in this repository (`2aefbd6`). The record keeps the copy of the tokens branch (`32fb2f0`). `docs/astra/metrics.csv` is the file of the handoff branch, which holds every row of the other branches.

Limits: the figures in `HANDOFF.md` and `docs/astra/` stay as their author wrote them and describe `afe986a`, not this branch. The measurements of this branch are in `docs/PROGRESS.md` ("Restack on main"). Only the files that conflicted or that F87 and F88 change were read line by line here.

## F87. A wide table is measured before the first paint

On a screen narrower than the table, the conversation list and the review queue returned to a position below the saved one: 32px lower at 720px and 56px lower at 390px, which is the height of the hint "This table is wider than the screen". F85 restores the position in the first animation frame after the list appears. `useOverflow` learned that the table overflows from a passive effect, so the hint could arrive after that frame and move the rows. The order depended on timing. The queue branch alone passed, and together with the tables branch (F83) the step failed in `npm run contrast` and `npm run access`.

`useOverflow` now measures in a layout effect. React renders the hint and the styles of the scroll area before the browser paints, so the frame in which the position is restored has the final layout. The evidence pane uses the same hook and gets its answer one frame earlier.

Checked on the static demo at 1440, 720, 390 and 320px with three runs each: the record returns to the saved position within 1px in 12 of 12 runs. Before the change the step failed at 720, 390 and 320px.

Limits: a layout change that arrives later (a web font that loads after the first frame, a resized window) can still move the rows after the position was restored. The Playwright test at 390px passes with and without the change in the development build of the full app. The walk on the static demo is the check that fails without it.

## F88. A label is sent without holding the keyboard (changes F79)

F79 returned the keyboard to the turn only after the backend confirmed a label, and the button of the form was disabled during the save. Keys typed during the save went to the wrong control. The recorded sequence of 29 keys for two labels on one turn saved one label or none when the keys came with no pause (0 of 3 runs on the combined demo). In one run the keys reached "Remove" and removed the label that had just been saved. With a pause of 20ms or more per key both labels were saved. With a real backend the save is a network round trip, so a fast labeler can meet the same gap.

Sending a label now closes its form and returns the keyboard to the turn at once. The page says "Saving A3 on turn 2." A label appears in "Your labels" and beside its turn, and the page says "Saved", only after the backend confirmed it (section 8 of `AGENTS.md`, forms and states). Labels go to the backend one after another in the order sent.

A label that the backend refuses gets its form back with its turns and the values that were entered, and the error summary takes the focus. When another form is open at that moment, a notice names the label that was not saved, and its form opens after the open form is sent or closed. Nothing that the labeler entered in either form is replaced. The frontend still sends a label as it is. The backend decides whether a direction is missing (hard rule 7).

Considered and not done: keeping the keyboard in the form and replaying the keys after the answer. A page cannot replay the Tab key or the arrow keys of a radio group, so the result would differ from what the labeler typed.

Limits: a refused label closes and reopens its form, which a person sees as a short flicker. A label that is still being saved when the tab closes may not reach the backend; the page said "Saving" and never "Saved" in that case. With no pause the sequence saved both labels in 6 of 6 runs on the static demo and in the Playwright test against the full app. No labeler has used the changed form.

Confirmed on 2026-12-12: a researcher read the two options (this behavior, or keeping the keyboard in the form until the backend answers and losing keys typed in between) and chose this behavior.

## F89. Group the admin pages, shorten the labeling hints and keep Save in view

A desk review of `main` at `a9c2206` on 2026-12-13 measured repetition and scrolling in the static demo at 1440 and 390px. The researcher was offered these three changes as one set. No contract change.

The admin sidebar listed 12 pages in one column, and the overview repeated 11 of them under "Go to", each with a line of description. Section 8 of `AGENTS.md` asks to show each fact once. The sidebar now shows four named groups: Collect (Upload, Chat), Label and review (Conversations, Review), Analyze (Results, Agreement, Export) and Settings (Taxonomy, Models, Safety). Overview stands first and Method last. The overview keeps its counts and their links and drops the list. A group is a nested list that its name labels (`aria-labelledby`). It is not a heading, so every page keeps one `h1` and its heading order. A clinician (4 pages) and a tester (2 pages) keep one list without groups.

The labeling and review pages explained the choice of turns three times and the keys in two places: 91 words in five hints on the review form. The keys now stand in one line above the conversation, and the choice of turns appears once, beside the sentence that names the target of the label: 62 words in four hints. The sentence that names the target is unchanged and still announces each change.

At 1440 by 900 pixels the button "Save the review" stood 3,106px down a page of 3,174px, below the 20 categories. A reviewer who added no label still scrolled past them to save. On a screen at least 60rem wide and 40rem tall, the button and the save state ("Your changes are not saved yet.", the refusal, the saved notice) now stay at the lower edge of the rubric column while the page scrolls (rule 20 of the research document asks to show save state). A scroll padding of 144px at the bottom of the page keeps a control that gets the focus above that area. A narrower or shorter screen keeps the button at the end of the form, because a fixed area would cover a large part of a small screen. The sentence about saving without labels moved to the end of "Failure labels".

The login page put the name of the role picker beside the three roles, and "Tester" wrapped to a second line at the width of the form. The name now stands above the roles, which fit in one row at 1440 and at 320px.

Considered and not done: folding the failure map of the Agreement page into the table of paired counts, which shows the same counts and kappa. That reverses part of F80 and was offered to the researcher as a separate choice. Showing the synthetic line once for the whole failure map: F80 keeps it on every panel on purpose.

Limits: the names of the groups are a proposal, and nobody has tested them with an admin. In a window 768px tall the account menu now sits below the last link, and the sidebar scrolls to reach it. Before the change it fitted at that height. At 1440 by 900 it still fits. The full-page images of `npm run screenshots` cannot show the area that stays in view, so it was checked in a viewport of 1440 by 900 and 1024 by 768 pixels with a script that was run by hand. No reviewer has used the changed form.
