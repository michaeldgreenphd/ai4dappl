# Real Answer AI: frontend

Real Answer AI is a research platform for studying how AI chatbots answer health questions. Its chat assistant is called Adda: in the live chat every model answers under that name. Researchers collect conversations, label them against a failure taxonomy, have clinicians grade them without knowing which model wrote them, and export the results as datasets. It is a research tool, not a clinical service.

This repo holds every page and the interface text. The backend repo, `ai4dappl-backend`, holds the data model, login, the taxonomy, the model providers, the safety layer, the PHI check, the statistics, the exports and the API contract.

## Quick start

```bash
npm install
npm run dev
```

The app serves on http://localhost:3000 and expects the backend on http://localhost:8000. `docs/LOCAL_DEV.md` shows how to run both.

## Where to read next

- `AGENTS.md`: ground rules, commands and design rules. Read it before you change anything.
- `docs/PROGRESS.md`: what is built and what is next.
- `docs/PLAN.md`: the pages.
- `docs/design.md`: the design system (tokens, colors, shared classes, checks). `docs/design-research.md` is the research behind it, and `docs/design-pass.md` has the screenshots and the checklist results.
- `docs/DECISIONS.md`: decisions and their reasons.
