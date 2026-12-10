import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Taxonomy" };

export default function AdminTaxonomyDemoPage() {
  return <DemoScreen name="admin-taxonomy" />;
}
