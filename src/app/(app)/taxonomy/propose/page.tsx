import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { proposeScreen } from "./screen";

export const metadata: Metadata = { title: "Propose a category" };

export default function ProposePage(props: PageProps) {
  return serverScreen(proposeScreen, props);
}
