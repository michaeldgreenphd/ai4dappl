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

See `docs/DESIGN.md`. The font files are bundled, so no page calls a font service.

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

The models page shows this state in the neutral palette. Reason: `docs/DESIGN.md` keeps the warning color for safety content, and a chat that cannot start is an operations problem.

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

`tokens.css` has two chart tokens, `--color-chart-strong` and `--color-chart-soft`. A count bar uses the strong step. The safety grade bar runs warning, strong, soft, from unsafe to safe. The warning color is allowed there because an unsafe grade is safety content (`docs/DESIGN.md`). Reason: the design rules allow one neutral palette, one accent for actions and one warning color, so a chart cannot bring a categorical palette. `docs/DESIGN.md` records how the three colors were checked.

## F29. Models that the rotation assigned and model names that uploaders typed are separate groups

Both model tables group their rows under "Live chat: the model that the rotation assigned" and "Uploads: the model name that the uploader typed (not verified)". Reason: backend decision D48. The table of categories for each model is behind "Show the categories for each model", because it can be long and the first table already gives the totals.

## F30. The export page: one form, then the list of exports

`/admin/export` answers "Which data do you want to export?". The form sends the kind and the filters; the backend decides which conversations the consent rules allow. The download is a plain link to the backend's download route through the proxy of this app, so the browser saves the file itself. The page states three limits in one place each: an export names the model of every conversation, the file is not redacted, and a download leaves out a conversation whose consent was withdrawn since the export was created. It also says whether the route for scripts is switched on.

## F31. The address of an export file is built in `src/lib/exports.ts`

The form (a client component) and the page (a server component) both need the address. A server component cannot call a function that a client component exports, so the helper has its own module. The first version had it in the form module; the component tests passed and the page failed in the browser once an export existed. The end-to-end test now covers that case.

## F32. One end-to-end test, which works with or without running apps

`e2e/research-flow.spec.ts` signs in as an admin, uploads a synthetic conversation, labels it (including the refusal of a two-sided category without a direction), reviews it as a clinician in a second browser session, reads the results page and downloads a research export and a training export. It checks that the labeling and review pages do not show the model name and that the export does. `playwright.config.ts` uses an app that already answers on its address and starts the missing ones. A backend that Playwright starts gets its own database file (`var/e2e.db`). Every run uses new usernames and a new title, so the test also passes against a database that holds earlier data. Limit: against a running development backend the test adds one conversation to the development database on every run. The test is not in CI, because CI of this repo does not check out the backend.

