import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Export" };

export default function ExportDemoPage() {
  return <DemoScreen name="admin-export" />;
}
