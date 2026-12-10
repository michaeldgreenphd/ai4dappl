import type { Metadata } from "next";

import { DemoScreen } from "@/demo/DemoScreen";

export const metadata: Metadata = { title: "Upload" };

export default function UploadDemoPage() {
  return <DemoScreen name="admin-upload" />;
}
