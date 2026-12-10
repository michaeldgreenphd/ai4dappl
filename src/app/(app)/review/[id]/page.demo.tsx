import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";
import { demoConversationParams } from "@/demo/slots";

export const metadata: Metadata = { title: "Review a conversation" };

export const dynamicParams = false;

export function generateStaticParams() {
  return demoConversationParams();
}

export default function ReviewDemoPage() {
  return <DemoScreen name="review-detail" />;
}
