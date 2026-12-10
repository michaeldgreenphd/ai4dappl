import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Chat" };

export default function ChatDemoPage() {
  return <DemoScreen name="chat" />;
}
