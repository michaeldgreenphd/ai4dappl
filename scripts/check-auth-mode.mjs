// Build guard: refuse a production build against a backend in open login mode.
//
// Runs before `next build` (see "prebuild" in package.json). The build counts
// as a production build unless APP_ENV is "development" or "test". For a
// production build the script asks the backend for its login mode and stops
// the build when the mode is open or when the backend cannot be reached.
//
// Hard rule: do not remove this script from the build and do not add a way to
// skip it (AGENTS.md, hard rule 3).

export async function checkAuthMode({ env = process.env, fetchImpl = fetch } = {}) {
  // The static demo has its own command. Keeping DEMO_MODE out of this build
  // means that no setting turns the full application into a build that skips
  // the login check.
  if (env.DEMO_MODE === "true") {
    return {
      ok: false,
      message:
        "Refusing to build: DEMO_MODE=true belongs to `npm run build:demo`, which writes the " +
        "static demo with synthetic data.\n`npm run build` builds the full application and " +
        "keeps its login check. Unset DEMO_MODE, or run `npm run build:demo`.",
    };
  }
  const url = env.BACKEND_URL ?? "http://localhost:8000";
  const appEnv = env.APP_ENV ?? "production";
  if (appEnv === "development" || appEnv === "test") {
    return {
      ok: true,
      message: `APP_ENV=${appEnv}: not a production build, login mode not checked.`,
    };
  }
  let meta;
  try {
    const response = await fetchImpl(new URL("/api/v1/meta", url), {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`the backend answered ${response.status}`);
    }
    meta = await response.json();
  } catch (error) {
    return {
      ok: false,
      message:
        `Refusing to build for production: cannot read the login mode from ${url} ` +
        `(${error instanceof Error ? error.message : String(error)}).\n` +
        "Start the backend and set BACKEND_URL, or set APP_ENV=development for a local development build.",
    };
  }
  if (meta.open_login || meta.auth_mode === "open") {
    return {
      ok: false,
      message:
        `Refusing to build for production: the backend at ${url} is in open login mode ` +
        "(AUTH_MODE=open), where anyone can sign in.\n" +
        "Configure real accounts on the backend, or set APP_ENV=development for a local development build.",
    };
  }
  return { ok: true, message: `Backend login mode is "${meta.auth_mode}". Building for production.` };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await checkAuthMode();
  if (!result.ok) {
    console.error(result.message);
    process.exit(1);
  }
  console.log(result.message);
}
