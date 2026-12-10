# AGENTS.md: ground rules for the frontend

Read this file and `docs/PROGRESS.md` before you change anything. This file is written for an agent or a person who has never seen the original brief.

## 1. What this is

AI for People is a research platform for studying how AI chatbots answer health questions. Two researchers use it to collect conversations, label them against a failure taxonomy, have clinicians grade them without knowing which model wrote them, and export the results as datasets. It is a research tool, not a clinical service.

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
                        build-demo, check-demo-bundle, check-full-build, capture_demo_fixtures.py
.github/workflows/      ci.yml (checks), pages.yml (publishes the demo from main)
docs/                   PLAN, PROGRESS, DECISIONS, DESIGN, LOCAL_DEV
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

### The static demo

`npm run build:demo` writes a static site for GitHub Pages. It has no backend. A mock backend in `src/demo/backend.ts` runs in the browser, answers the typed client from synthetic fixtures and keeps changes in `localStorage`. `docs/DECISIONS.md` (F33 to F45) gives the reasons and the limits.

- The demo build uses only the route files that end in `.demo.tsx`. A new page needs three files: `screen.tsx` (the body), `page.tsx` (calls `serverScreen`) and `page.demo.tsx` (renders `DemoScreen`). Add the screen to `src/demo/screens.ts`.
- The mock backend is the one place in this repo that repeats backend rules. It is an exception to hard rule 7 and it exists in the demo build only. Do not copy a rule from it into a page.
- The route table of the mock backend takes its types from `src/api/schema.d.ts`. After a contract change, regenerate the client, run `npm run demo:fixtures` and fix the type errors.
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
- Define a term once and keep using the same term. The terms in this repo: open login, safety layer, red-flag check, PHI check, two-sided category, direction, live version, labeler, reviewer.
- No em-dashes. No emoji. Interface text uses plain words that a patient or a physician would understand.

## 8. Design rules

The overall feel is clean, simple, welcoming and calm. The product should look like a well-made research tool from a small team. It should not look like an AI product, and it should not look like Claude.

The rules follow Adam Kucharski's "Ten reasons your vibe-coded dashboard looks terrible" (kucharski.substack.com/p/ten-reasons-your-vibe-coded-dashboard):

1. Every page answers one question, stated in its heading. The first thing on the page is what a user needs to act on.
2. Clear visual hierarchy: one primary element per page. Not every block gets the same border, background and weight.
3. No hero charts. Size any chart to its importance.
4. No data dumps. Tables show the few columns needed, readable without horizontal scroll, with detail one click away.
5. Label things directly. No separate legends when a label can sit on the line or bar. Every axis is labeled.
6. Put the key number where it can be compared, not tucked at the end of a bar with an abbreviation.
7. Show each fact once.
8. Light background, one neutral palette plus one accent color for actions and one for safety warnings. No dark "tech" theme, no gradients, no glow.
9. Choose fonts deliberately; avoid default picks (IBM Plex Mono, Archivo, Inter as an unexamined default). The choice and its reason are in `docs/DESIGN.md`.
10. One spacing scale, one type scale (at most 5 sizes), one corner radius. They are defined as tokens in `src/styles/tokens.css`. Use only those tokens. `npm run lint` fails on a raw color, a raw font size or a raw radius outside the token file.

Also avoid: emoji in the interface, cards inside cards, stat tiles with up-arrows, "AI sparkle" icons, purple-to-blue anything, placeholder marketing copy. Use plain words everywhere. Meet WCAG 2.1 AA contrast and keyboard navigation.

### Login page design

Clean, simple and welcoming. A short name for the product, one sentence on what it is for, the form, nothing else. Generous whitespace, a warm neutral background, readable type, one accent color on the button.

No illustrations, gradients, glassmorphism, animated backgrounds, stock photos or chat-bubble logos. The page must not look like Claude or any other AI product's interface: no orange or terracotta Claude palette, no sparkle or star icons, no "Ask me anything" hero text.

### How to apply the rules

- Before you add a page, write its heading as the question that the page answers. If you cannot, the page is doing two jobs.
- Before you add a border, a background or a bold weight, check whether the page already has its one primary element.
- Before you add a chart, check whether a table with the number in a column answers the question. The results page has at most two charts.
- Before you add a color, check `tokens.css`. The accent color marks actions. The warning color marks safety content only.
- Check each page with the keyboard alone: every control is reachable, focus is visible, and the order follows the reading order.
