# Running the frontend and the backend together

You need Node 22 with npm for this repo, and Python 3.12 with [uv](https://docs.astral.sh/uv/) for the backend. No API key is needed: the backend's mock provider answers chat messages.

## 1. Put the two repos side by side

```
some-folder/
  ai4dappl/           this repo
  ai4dappl-backend/   the backend
```

## 2. Start the backend

```bash
cd ai4dappl-backend
make install
make dev
```

`make dev` creates the local database, loads the taxonomy and the synthetic seed conversations, and serves the API on http://localhost:8000. The API docs are at http://localhost:8000/docs.

## 3. Start the frontend

In a second terminal:

```bash
cd ai4dappl
npm install
npm run dev
```

Open http://localhost:3000. The frontend reads the backend address from `BACKEND_URL` (default `http://localhost:8000`). To change it, copy `.env.example` to `.env.local` and edit the value.

## 4. Sign in

The backend starts in open login mode. Type any username and any password, pick a role below the button and select "Sign in". The first login with a new username creates that user. You can switch role later from the account menu at the bottom of the sidebar.

Every page shows the line "Demo login: anyone can sign in." while the backend is in open login mode.

## When the API contract changes

The backend owns the contract. After a change to a route or a schema:

```bash
cd ai4dappl-backend && make openapi
cd ../ai4dappl && npm run generate:api
```

`npm run generate:api` reads `../ai4dappl-backend/openapi.json` by default. Set `BACKEND_OPENAPI` to use another path.

## Tests and checks

```bash
npm test        # component tests
npm run lint    # ESLint, type check, token check
npm run scan    # keys and PHI patterns
npm run e2e     # end-to-end test
npm run build:demo   # the static demo, with the check of its files for keys
```

`npm run e2e` runs one Playwright test: login, upload, labeling, review, results and export, with the mock provider. It uses an app that already answers on its address (http://localhost:8000 and http://localhost:3000) and starts the ones that are missing. A backend that the test starts uses its own database file, `var/e2e.db` in the backend repo. Against a backend that you started yourself, each run adds one conversation to your development database. Set `BACKEND_DIR` when the backend repo is not at `../ai4dappl-backend`.

## Production build

`npm run build` counts as a production build unless `APP_ENV` is `development` or `test`. A production build asks the backend for its login mode. The build stops when the mode is open or when the backend cannot be reached. For a local development build use `APP_ENV=development npm run build`. `npm run build` refuses `DEMO_MODE=true`.

## Static demo for GitHub Pages

The static demo is a second build of the same pages. It needs no backend: a mock backend runs in the browser on bundled synthetic conversations, and changes stay in the visitor's browser.

```bash
npm run build:demo
```

The command writes the site to `out/` and then checks every built file for keys, secret values, a backend address and server routes. The site expects to be served under `/ai4dappl`. To look at it locally, serve a folder that holds `out` under that name:

```bash
mkdir -p /tmp/demo-site && ln -sfn "$PWD/out" /tmp/demo-site/ai4dappl
```

```bash
python3 -m http.server 4173 --directory /tmp/demo-site
```

Then open http://localhost:4173/ai4dappl/. Set `DEMO_BASE_PATH` to build for another path (an empty value serves the site from the root).

`.github/workflows/pages.yml` builds and publishes the demo on every push to `main`, and when someone starts it by hand. It needs one setting in the repository on GitHub: Settings > Pages > Build and deployment > Source: GitHub Actions. The address is then https://michaeldgreenphd.github.io/ai4dappl/.

`npm run demo:fixtures` writes the fixtures again. It runs the backend inside one Python process with an in-memory database and the mock provider, replays a fixed list of synthetic uploads, labels, reviews, chats and exports, and writes the answers to `src/demo/fixtures.ts` and `src/demo/fixturesAdmin.ts`. Run it after a change to the API contract, the taxonomy, the consent text or the red-flag rules.

What the demo does not do: it calls no model (chat replies are scripted), its upload parser reads pasted text and JSON only, its PHI check looks for email addresses, phone numbers and Social Security numbers only, and its results and agreement pages show fixed figures for the bundled conversations.

## Common problems

- **"The backend cannot be reached"**: the backend is not running, or `BACKEND_URL` points to the wrong address.
- **Type errors after pulling**: the generated client is out of date. Run `npm run generate:api`.
