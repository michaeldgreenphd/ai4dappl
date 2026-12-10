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
