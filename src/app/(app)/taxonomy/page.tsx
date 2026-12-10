import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { taxonomyScreen } from "./screen";

export const metadata: Metadata = { title: "Taxonomy" };

export default function TaxonomyPage(props: PageProps) {
  return serverScreen(taxonomyScreen, props);
}
