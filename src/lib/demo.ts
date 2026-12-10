/*
 * Build-time switches of the demo build (`npm run build:demo`).
 *
 * The demo build is a static export for GitHub Pages. It has no backend: the
 * typed client sends every request to the mock backend in src/demo, which
 * runs in the browser. next.config.ts sets both values.
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

/* The path that the site is served under, for example "/ai4dappl". Links made
 * with next/link add it by themselves. Use it for any other address. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/* Sent on `window` when a component asks for the page data to be read again. */
export const REFRESH_EVENT = "afp-demo-refresh";

let quietSearch: string | null = null;

/*
 * Changes the address without asking for the page data again. The server
 * pages of the full application behave this way by themselves. The demo
 * screens read their data in the browser, so they need to be told.
 */
export function replaceUrlQuietly(path: string): void {
  const url = new URL(`${BASE_PATH}${path}`, window.location.origin);
  if (DEMO_MODE && !url.pathname.endsWith("/")) {
    // The demo build serves every page with a trailing slash.
    url.pathname = `${url.pathname}/`;
  }
  quietSearch = url.search;
  window.history.replaceState(null, "", url);
}

/* True when the address was last changed by replaceUrlQuietly to this query. */
export function isQuietSearch(search: string): boolean {
  return quietSearch !== null && quietSearch === search;
}

export function clearQuietSearch(): void {
  quietSearch = null;
}
