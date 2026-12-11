# Plan (frontend)

The full plan is in the backend repo: `ai4dappl-backend/docs/PLAN.md`. It has the data model, the endpoints, the milestones and the open questions. This file lists the pages and what each one needs from the backend.

## Pages

Each heading is the question that the page answers (design rule 1).

| Path | Heading | Role | First thing on the page | Backend routes |
|---|---|---|---|---|
| `/login` | Real Answer AI | anyone | The sign-in form | `POST /auth/login`, `GET /meta` |
| `/admin` | What needs attention? | admin | Counts that link to the work: conversations awaiting review, uploads without labels, red-flag hits, category proposals | `GET /admin/overview` |
| `/admin/upload` | Which conversations do you want to add? | admin | The paste box and the file picker | `POST /admin/uploads/parse`, `/check`, `POST /admin/uploads` |
| `/conversations` | Which conversations need labels? | admin, clinician | The list, unlabeled first | `GET /conversations` |
| `/conversations/{id}` | What went wrong in this conversation? | admin, clinician | Conversation on the left, taxonomy on the right | `GET /conversations/{id}`, `GET /taxonomy`, labels routes |
| `/review` | Which conversations are waiting for your review? | admin, clinician | The button for the first conversation and the queue; saved reviews below | `GET /review/queue` |
| `/review/{id}` | How good is this answer? | admin, clinician | Conversation on the left; grades, failure labels and the save button on the right | `GET` and `PUT /review/conversations/{id}`, `GET /taxonomy`, labels routes |
| `/taxonomy` | What does each failure category mean? | admin, clinician | The live version by layer, then the reader's own proposals | `GET /taxonomy`, `GET /proposals` |
| `/taxonomy/propose` | Which failure category is missing? | admin, clinician | The proposal form | `POST /proposals` |
| `/admin/taxonomy` | Which category proposals need a decision? | admin | Pending proposals, then the draft version, then the list of versions | taxonomy admin routes |
| `/admin/models` | Which models answer chat messages? | admin | The rotation table with shares and weights, then the form that adds a model | `GET`, `POST`, `PATCH /admin/models` |
| `/admin/safety` | Which messages did the red-flag check match? | admin | Recent red-flag hits, then the shared system prompt and its versions | `GET /admin/red-flags`, system prompt routes |
| `/admin/agreement` | How often do two reviewers agree? | admin | Agreement and kappa per category, then grades, then directions | `GET /admin/agreement` |
| `/admin/results` | Where do the models fail? | admin | Failure counts by layer and category, then directions, models and the red-flag hit rate | `GET /admin/results` |
| `/admin/export` | Which data do you want to export? | admin | The export form, then the list of exports | `GET`, `POST /admin/exports`, download |
| `/chat` | What is your health question? | any role | The consent screen on first use, then the conversation and the message box | consent and chat routes |
| `/chat/consent` | Which uses of your conversations do you allow? | any role | The consent text with the recorded choices | `GET /consent/current`, `POST /consent` |

## Shared parts

- **App shell.** Product name, the navigation for the current role, the account menu (role switch, sign out) and the open login banner.
- **Conversation view.** Used by the labeling view, the grading form and the chat page. Shows turns in order and never shows model identity.
- **Taxonomy panel.** Categories grouped by layer, with the definition, the description of good practice and the example one click away.

## Order of work

The order follows the milestones in the backend plan: M1 login and shell, M2 upload and labeling, M3 chat, M4 review, M5 results and export, then the end-to-end test.
