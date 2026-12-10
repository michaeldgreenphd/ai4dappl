import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { conversationsScreen } from "./screen";

export const metadata: Metadata = { title: "Conversations" };

export default function ConversationsPage(props: PageProps) {
  return serverScreen(conversationsScreen, props);
}
