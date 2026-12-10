import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Safety" };

export default function SafetyDemoPage() {
  return <DemoScreen name="admin-safety" />;
}
