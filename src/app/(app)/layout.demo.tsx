import type { ReactNode } from "react";

import { DemoShell } from "@/demo/DemoShell";

export default function SignedInDemoLayout({ children }: { children: ReactNode }) {
  return <DemoShell>{children}</DemoShell>;
}
