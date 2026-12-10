import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Review" };

export default function ReviewQueueDemoPage() {
  return <DemoScreen name="review" />;
}
