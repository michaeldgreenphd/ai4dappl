import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Overview" };

export default function AdminOverviewDemoPage() {
  return <DemoScreen name="admin" />;
}
