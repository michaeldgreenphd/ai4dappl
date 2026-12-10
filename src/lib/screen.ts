/*
 * A screen is the content of one page: it loads its data through the typed
 * client that it is given and returns what the page shows.
 *
 * The full application calls a screen from a server component, with the
 * client of src/api/server.ts. The demo build calls the same screen in the
 * browser, with the mock client. A screen therefore imports nothing that only
 * works on the server.
 */
import type { ReactNode } from "react";

import type { ApiClient } from "@/api/client";

export type ScreenContext = {
  /* The query string of the address, one value per name. */
  query: Record<string, string | undefined>;
  /* The named parts of the address, for example the id in /review/7. */
  params: Record<string, string | undefined>;
  /* Stops the screen and shows "not found". */
  notFound: () => never;
};

export type Screen = (api: ApiClient, context: ScreenContext) => Promise<ReactNode>;
