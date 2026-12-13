import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Method" };

export default function MethodDemoPage() {
  return <DemoScreen name="method" />;
}
