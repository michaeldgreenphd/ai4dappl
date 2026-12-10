import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { labelingScreen } from "./screen";

export const metadata: Metadata = { title: "Label a conversation" };

export default function LabelingPage(props: PageProps) {
  return serverScreen(labelingScreen, props);
}
