import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Agreement" };

export default function AgreementDemoPage() {
  return <DemoScreen name="admin-agreement" />;
}
