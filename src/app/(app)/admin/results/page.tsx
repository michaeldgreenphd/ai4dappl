import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { resultsScreen } from "./screen";

export const metadata: Metadata = { title: "Results" };

export default function ResultsPage(props: PageProps) {
  return serverScreen(resultsScreen, props);
}
