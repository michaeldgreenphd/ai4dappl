import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Models" };

export default function ModelsDemoPage() {
  return <DemoScreen name="admin-models" />;
}
