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
- Stand-in pages for `/review` and `/chat` until M3 and M4.

## Tested

15 component and script tests pass (`npm test`): the login form (fields, one button, role picker below the button, default role, chosen role, backend error message), the production build guard, the token check and the scan.

Checked by hand in a browser against the backend with the seed data: login, the overview, the role switch, sign out, and the redirects for a signed-out user and for a clinician who opens `/admin`.

## Left

- M2: upload with preview and PHI resolution, conversation list, labeling view, category proposals, taxonomy page.
- M3: consent screen, chat page, models page.
- M4: review queue, grading form, agreement table.
- M5: results page, export page, the end-to-end test.
