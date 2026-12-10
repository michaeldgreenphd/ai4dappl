import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Propose a category" };

export default function ProposeDemoPage() {
  return <DemoScreen name="taxonomy-propose" />;
}
