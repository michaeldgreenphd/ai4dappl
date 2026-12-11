# Real Answer AI | orientation

The study records how an assistant answers and how reviewers judge those answers. It provides no clinical service. No participants took part in this audit.

I read both CLAUDE files (each points to AGENTS), both sets of ground rules, progress, README and local development notes, the demo decisions F33 to F45, the design contract, taxonomy v0.1 and OpenAPI 0.1.0. The starting revisions are 48bf976 (frontend) and be17105 (backend).

- The browser uses a generated client. FastAPI owns consent, masking, the safety layer, the check for identifying text, agreement and export. Preserve both guards against open login in production. Local integration tests use only the mock provider.
- The static build serves under `/ai4dappl`. It uses scripted answers and synthetic records in browser storage. Agreement, results and exported records come from captured data. Changes in a browser do not recompute those figures. The demo checks fewer patterns than the server. Either check can miss names and flag harmless text.
- Layer A has 11 categories for the answer. Layer B has 9 for clinical reasoning. A3 records over-referral or under-referral. B1 records over-trust or under-trust in the narrator. The backend supplies categories, directions and definitions. Labels cover a conversation or one or two turns.
- Patients use the Tester role. Chat identifies Adda as an AI assistant. Reviewers see “Assistant” and their own labels only. Never expose another reviewer's labels in a blind review. A note marked “You” preserves that boundary.
- Agreement uses pairs of completed reviews. The starting contract gives counts and kappa without intervals. Export jobs are typed. Their download responses omit the schema of a line. Changes start in the backend, then the frontend regenerates its client and fixtures.
- Section 8 of AGENTS governs the 38 rules. Retain the bundled Source Sans 3 face, one teal accent, semantic warning, error and completion colors, and the 16/24 reading size. No change to the shared prompt, live taxonomy or deployment.
