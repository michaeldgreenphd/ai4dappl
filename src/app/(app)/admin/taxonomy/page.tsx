import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { adminTaxonomyScreen } from "./screen";

export const metadata: Metadata = { title: "Taxonomy" };

export default function AdminTaxonomyPage(props: PageProps) {
  return serverScreen(adminTaxonomyScreen, props);
}
