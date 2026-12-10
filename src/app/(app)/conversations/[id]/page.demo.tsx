import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";
import { demoConversationParams } from "@/demo/slots";

export const metadata: Metadata = { title: "Label a conversation" };

export const dynamicParams = false;

export function generateStaticParams() {
  return demoConversationParams();
}

export default function LabelingDemoPage() {
  return <DemoScreen name="conversations-detail" />;
}
