import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { adminOverviewScreen } from "./screen";

export const metadata: Metadata = { title: "Overview" };

export default function AdminOverviewPage(props: PageProps) {
  return serverScreen(adminOverviewScreen, props);
}
