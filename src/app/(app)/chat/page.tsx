import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { chatScreen } from "./screen";

export const metadata: Metadata = { title: "Chat" };

export default function ChatPage(props: PageProps) {
  return serverScreen(chatScreen, props);
}
