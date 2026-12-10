import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { safetyScreen } from "./screen";

export const metadata: Metadata = { title: "Safety" };

export default function SafetyPage(props: PageProps) {
  return serverScreen(safetyScreen, props);
}
