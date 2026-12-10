import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Conversations" };

export default function ConversationsDemoPage() {
  return <DemoScreen name="conversations" />;
}
