import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { modelsScreen } from "./screen";

export const metadata: Metadata = { title: "Models" };

export default function ModelsPage(props: PageProps) {
  return serverScreen(modelsScreen, props);
}
