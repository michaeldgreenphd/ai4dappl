import type { Metadata } from "next";

import { DemoLogin } from "@/demo/DemoLogin";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginDemoPage() {
  return <DemoLogin />;
}
