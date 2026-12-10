import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { exportScreen } from "./screen";

export const metadata: Metadata = { title: "Export" };

export default function ExportPage(props: PageProps) {
  return serverScreen(exportScreen, props);
}
