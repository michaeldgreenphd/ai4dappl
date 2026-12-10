import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Results" };

export default function ResultsDemoPage() {
  return <DemoScreen name="admin-results" />;
}
