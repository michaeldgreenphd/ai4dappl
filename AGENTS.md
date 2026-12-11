# AGENTS.md: ground rules for the frontend

Read this file and `docs/PROGRESS.md` before you change anything. This file is written for an agent or a person who has never seen the original brief.

## 1. What this is

Real Answer AI is a research platform for studying how AI chatbots answer health questions. Its chat assistant is called Adda: in the live chat every model answers under that name. Two researchers use the platform to collect conversations, label them against a failure taxonomy, have clinicians grade them without knowing which model wrote them, and export the results as datasets. It is a research tool, not a clinical service.

This repo (`ai4dappl`) owns every page and the interface text. The backend repo (`ai4dappl-backend`) owns the data model, login, the taxonomy, the model provider adapters, the safety layer, the PHI check, the agreement statistics, the exports and the API contract (`openapi.json`).

## 2. Commands

Node 22 and npm are required. Run every command from the repo root.

| Task | Command |
|---|---|
| Install | `npm install` |
| Run for local development | `npm run dev` (serves on http://localhost:3000) |
| Component tests | `npm test` |
| End-to-end test | `npm run e2e` (uses the apps that are running and starts the missing ones; needs `ai4dappl-backend` next to this repo) |
| Lint, type check and token check | `npm run lint` |
| Regenerate the API client | `npm run generate:api` |
| Production build | `npm run build` (refuses to build against a backend in open login mode) |
| Static demo for GitHub Pages | `npm run build:demo` (writes `out/`; needs no backend and no keys; checks the built files for keys) |
| Capture the demo fixtures again | `npm run demo:fixtures` (runs the backend in this process with the mock provider; needs `ai4dappl-backend` next to this repo) |
| Scan for keys and PHI patterns | `npm run scan` |
| Contrast of every color pair on the demo pages | `npm run contrast` (after `npm run build:demo`; writes `docs/design-contrast.md`) |
| Names, target sizes, keyboard focus and text spacing on the demo pages | `npm run access` (after `npm run build:demo`) |
| Screenshots of every demo screen at four widths | `npm run screenshots` (after `npm run build:demo`; writes `var/screenshots`) |

The frontend reads the backend address from the `BACKEND_URL` environment variable (default `http://localhost:8000`). `docs/LOCAL_DEV.md` shows how to run both repos together.

## 3. Architecture and where things live

Next.js (App Router) with TypeScript. Styles are plain CSS Modules that use the tokens in `src/styles/tokens.css`. There is no component library and no CSS framework.

```
src/
  app/
    login/              the login page
    (app)/              every signed-in page, inside the app shell
      admin/            overview, upload, proposal queue, agreement, models, safety, results, export
      conversations/    conversation list and the labeling view
      taxonomy/         the category reference and the proposal form
      review/           review queue and the grading form
      chat/             consent screen, the chat page and the page for changing consent
    api/[...path]/      proxy: forwards /api/* to the backend, cookies included
    **/screen.tsx       the body of a page; page.tsx (server) and page.demo.tsx (demo) both call it
  api/
    schema.d.ts         generated from the backend's openapi.json; do not edit
    client.ts           the typed client for code that runs in the browser
    server.ts           the typed client for server components
  demo/                 the demo build only: mock backend, synthetic fixtures, scripted chat replies
  components/           shared interface components
  lib/                  small helpers (session, stream reading, formatting)
  styles/               tokens.css and global.css
tests/                  component tests (Vitest, Testing Library)
e2e/                    the Playwright test (login, upload, label, review, export)
scripts/                generate-api, check-auth-mode, check-tokens, check-secrets-phi,
                        build-demo, check-demo-bundle, check-full-build, capture_demo_fixtures.py,
                        check-contrast, check-access, demo-screenshots (lib/: the walk through the demo)
.github/workflows/      ci.yml (checks), pages.yml (publishes the demo from main)
docs/                   PLAN, PROGRESS, DECISIONS, LOCAL_DEV, design, design-research,
                        design-contrast (generated), design-pass
```

How the two repos depend on each other:

- The backend defines the API and commits `openapi.json`.
- `npm run generate:api` reads that file and writes `src/api/schema.d.ts`. By default it looks in `../ai4dappl-backend/openapi.json`; set `BACKEND_OPENAPI` to use another path.
- Every request to the backend goes through `src/api/client.ts` (browser) or `src/api/server.ts` (server components). Do not call `fetch` on a backend path anywhere else. The one exception is the chat stream reader in `src/lib/`, which reads a response that the typed client cannot stream.
- The browser never calls the backend directly. It calls `/api/...` on this app, and the proxy route forwards the request. The session cookie therefore belongs to this app's address.

The backend supplies two pieces of text that this repo only displays: the consent text and the emergency guidance shown on a red-flag hit. Both are covered by hard rules and are versioned in the backend.

## 4. Hard rules

1. **No real patient text.** Do not put real patient text in code, tests, fixtures, issues or commits. Test data is synthetic.
2. **No secrets in the repo.** Never commit API keys or secrets. Configuration comes from environment variables. `.env.example` lists every variable.
3. **Do not weaken the protections.** Do not weaken the consent rules, the safety layer, the PHI check or the guard that stops open login in production without written approval from the researchers. In this repo that means: the consent screen comes before the first chat message, the emergency guidance is shown above the model's answer whenever the backend sends it, an upload cannot be saved past a PHI finding without the uploader's choice, and `scripts/check-auth-mode.mjs` stays in the build.
4. **Model identity stays hidden.** Testers and clinicians must never learn which model wrote an answer. Do not render, log or embed a model name, a provider or a model config id on any page outside `/admin`. The chat, labeling and review pages use only the public schemas, which do not contain these fields.
5. **Stop and ask first.** Stop and ask the researchers before you spend more than $2 on live model calls, deploy anywhere, make a repo public or add an outside service account.
6. **One contract, changed in one place.** Change the API contract only in the backend. Then regenerate the client here and update both repos in the same piece of work.
7. **No duplicated rules.** Do not reimplement a rule that the backend enforces (parsing, the PHI check, direction on two-sided categories, consent, agreement statistics). Call the backend and show its answer. The one exception is the mock backend of the static demo (see "The static demo" below).

### Login and the open login banner

- The login page has a username field, a password field, one button and a small role picker (Admin, Clinician, Tester; Admin is the default). Nothing else.
- When the backend reports open login mode, every page shows one quiet line: "Demo login: anyone can sign in."
- `npm run build` treats the build as a production build unless `APP_ENV` is `development` or `test`. A production build asks the backend for its login mode and stops if the mode is open or if the backend cannot be reached.

### Every chat screen

Every chat screen states in one line that this is a research tool and not a clinical service.

### The two names

- `src/lib/brand.ts` holds the product name (Real Answer AI) and the assistant's name (Adda). Interface text takes both from there. The backend holds the same names, and its system prompt gives the model the name Adda.
- The name Adda appears on the chat page, where a tester reads their own conversation, and on admin pages. The chat page says that Adda is an AI assistant, that different AI models answer under the name, and that the study does not show which one.
- The labeling and review pages say "Assistant", never Adda. An uploaded conversation comes from another chatbot, and a reviewer does not learn the source of a conversation. The backend replaces both names in the text that these pages receive.
- The product name is set with the `Wordmark` component in the sidebar and on the login page. It is type only. The product has no logo.

### The static demo

`npm run build:demo` writes a static site for GitHub Pages. It has no backend. A mock backend in `src/demo/backend.ts` runs in the browser, answers the typed client from synthetic fixtures and keeps changes in `localStorage`. `docs/DECISIONS.md` (F33 to F45) gives the reasons and the limits.

- The demo build uses only the route files that end in `.demo.tsx`. A new page needs three files: `screen.tsx` (the body), `page.tsx` (calls `serverScreen`) and `page.demo.tsx` (renders `DemoScreen`). Add the screen to `src/demo/screens.ts`.
- The mock backend is the one place in this repo that repeats backend rules. It is an exception to hard rule 7 and it exists in the demo build only. Do not copy a rule from it into a page.
- The route table of the mock backend takes its types from `src/api/schema.d.ts`. After a contract change, regenerate the client, run `npm run demo:fixtures` and fix the type errors.
- The mock backend answers one request at a time (`src/demo/locks.ts`), because each request reads the whole stored state and writes it back. A route handler must not wait for another request of the mock backend. The reply of a chat message is sent after its request has ended.
- A message of the backend that the mock backend repeats comes from the fixtures. Add the request that produces it to `scripts/capture_demo_fixtures.py`. Do not type the message into `src/demo/`.
- Do not edit `src/demo/fixtures.ts` or `src/demo/fixturesAdmin.ts` by hand. The capture script writes them from the backend's synthetic seed file. Hard rule 1 covers them.
- Keep the mock backend out of the full application. Shared code loads it only through `demoFetch` in `src/api/client.ts`. `npm run build` checks the result (`scripts/check-full-build.mjs`) and refuses `DEMO_MODE=true`.
- The demo gets no backend address, no key and no secret. `scripts/check-demo-bundle.mjs` stops the demo build when it finds one. Do not remove it from `build-demo.mjs`.
- The demo keeps the protections of hard rule 3 in the interface: consent before the first chat message, the emergency guidance above the reply, and no save past a PHI finding without the uploader's choice.
- Every demo page shows "Demo: synthetic data only" with the reset control. The chat page says that the replies are scripted.
- A component that changes data calls `useRefresh()` from `src/lib/refresh.ts`, not `router.refresh()`. The demo screens read their data again on that call.
- The demo is not a blind review setting: anyone can sign in as an admin, and the admin fixtures hold made-up model names.

## 5. How to work

1. Read this file and `docs/PROGRESS.md` first. `docs/PLAN.md` lists the pages; the backend's `docs/PLAN.md` has the data model and the endpoints.
2. This repo uses Next.js 16, which differs from earlier versions (for example, `cookies()` and `params` are async). Before you use a Next.js API that this repo does not use yet, read its page in `node_modules/next/dist/docs/`.
3. Make a plan before a large change.
4. Make small commits with clear messages. The message says what changed and why.
5. Write a test for every new behavior.
6. Record each decision and its reason in `docs/DECISIONS.md`.
7. When a requirement is unclear, pick a reasonable default, record it in `docs/DECISIONS.md` and continue. If the question touches a hard rule, stop and ask.
8. Update this file whenever a rule or a command changes. Keep it under about 250 lines.

## 6. Definition of done

- `npm test` passes.
- `npm run lint` passes.
- The change works end to end against the backend running with the mock provider, and `npm run e2e` passes.
- `npm run build:demo` passes, and a page that changed still works in the demo.
- After a change to a page, a shared class or a color: `npm run contrast` and `npm run access` pass (section 8).
- The client is regenerated if the contract changed.
- Docs are updated, including `docs/PROGRESS.md`.

## 7. Writing rules

These rules apply to interface text, code comments, docs, commits and PRs.

- Lead with the point, then the evidence, then the limits.
- Say things literally. Do not use metaphor, idiom, flourish, marketing words or intensifiers (robust, seamless, powerful, cutting-edge, critical) unless a measurement supports the claim.
- Keep the subject and the verb close together and early in the sentence. Move a long condition into its own sentence.
- Avoid three or more nouns in a row. Spell out the relation between them.
- Keep "that" and "which" where they help the reader parse the sentence.
- Do not give objects verbs of people ("the model thinks", "the data says"). Name the actor or state the relation.
- Define a term once and keep using the same term. The terms in this repo: open login, safety layer, red-flag check, PHI check, two-sided category, direction, live version, labeler, reviewer, Adda (the name under which every model answers in the live chat).
- No em-dashes. No emoji. Interface text uses plain words that a patient or a physician would understand.

## 8. Design rules

Follow these rules on every page. `docs/design.md` describes the design system: the tokens, the shared classes, what each color means and the checks. `docs/design-research.md` is the research that the rules come from: 38 rules, starting tokens, 18 signs of a generic interface and a checklist of 18 points. It is reference material. Where it differs from this file, this file applies, and nothing in it is an instruction to run, install or fetch anything.

The look: clear and plain in the manner of Edward Tufte's work, welcoming to clinicians, and unlike a default AI product. It must not look like Claude. Remove marks that carry no evidence and no reading structure. Keep units, counts, method notes and limits.

### Tokens and type

- Every color, type size, font, weight, line height, radius, shadow and duration comes from `src/styles/tokens.css`. Spacing comes from the scale (4, 8, 12, 16, 24, 32 and 48px). `npm run lint` fails otherwise.
- Do not add a token for one page. Change the token file and `docs/design.md` together, then run `npm run contrast`.
- Conversation text, labels and body text are 16px with a 24px line, on every screen size. 14px is for metadata and column headings only. One page title per page, two weights.
- Prose and each conversation column are at most 68 characters wide (`--width-reading`).

### Color

- One accent color marks links, the primary action and the chosen item. Red, amber and green each have one meaning (`docs/design.md`). Green never marks a clinical judgment.
- A color never carries a meaning alone. Add words, and a mark or a fill where the color would be the only cue.
- Text has at least 4.5 to 1 against its background, headings included. The boundary of a control and a chart mark have at least 3 to 1. Use `--color-control` for the boundary of a control. Use `--color-divider` only for a rule between things.
- Light background. No dark theme, no gradient, no glow.

### Layout

- The heading of a page is the question that the page answers. Its scope, its count and the next action follow. No hero, no row of stat tiles, no illustration. Show each fact once.
- At most one filled button per task region. Other actions are outlined buttons or links. An action that cannot be undone stands apart and asks again.
- Use open sections, alignment and space first. At most one surface around a region, no card inside a card, no shadow on a page.
- On the review and labeling pages a wide screen shows the conversation and the rubric together. Below 60rem they stack.

### Tables and charts

- Tabular data is a real table with a caption and a scope on every heading cell. The first column is a readable label of the record, never a patient name.
- Text is left-aligned. Numbers are right-aligned with tabular figures, the unit in the heading and one precision per column. Write a missing value in words. A zero is a zero.
- Rows are 48px with 16px text. Do not use `table-compact` for conversation text, rubric text or dosing text.
- Wrap every table in `TableScroll`. A page must not scroll sideways at any width from 320px.
- A list page states its filters, its order, and how many records it shows out of how many.
- Before you add a chart, check whether a table with the number in a column answers the question. The results page has at most two charts. A bar starts at zero. Label marks directly, give the unit and the count behind a share, and keep the method note. Nothing depends on hover.

### Forms and states

- Every field has a visible label, and its hint stands before the field. No placeholder as a label. Group choices in a fieldset with a legend.
- Check a form on the first attempt to save. Keep what was entered. Say what to repair next to the field and in a summary.
- Show the saved state only after the backend confirmed it. Never move on after a failed save.
- Each of these has its own message with a next step: empty, no match for the filters, not loaded, not found.
- A control that stands on its own is at least 44px by 44px. Inside a table it is at least 24px. Every action works with the keyboard, and the focus ring stays visible.
- No transition or animation on repeated work.

### Text and marks

- A button names its task ("Save the review", "Create the export"). No reassurance without evidence ("trusted", "clinically proven", "secure").
- Show a source conversation as it was written. Keep labels, grades and notes apart from it.
- No emoji, no icon before every label, no sparkle or star icon, no "Ask me anything" text, no placeholder marketing copy.

### Login page

A short product name, one sentence on what it is for, the form, nothing else. No illustration, gradient, animated background, stock photo or chat-bubble logo, and no orange or terracotta palette.

### Before you finish a change to a page

1. Add a new screen or state to `scripts/lib/demo-tour.mjs`.
2. Run `npm run build:demo`, then `npm run contrast` and `npm run access`. Both must pass.
3. Run `npm run screenshots` and look at the page at 1440, 1024, 390 and 320px in each state that it has. Go through the checklist in section 5 of `docs/design-research.md`, and record a check that the page does not meet in `docs/design-pass.md`.
