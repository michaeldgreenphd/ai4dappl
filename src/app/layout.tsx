import type { Metadata } from "next";
import type { ReactNode } from "react";

import { KeyboardFocusInView } from "@/components/KeyboardFocusInView";

import "@fontsource-variable/source-sans-3/wght.css";
import "@/styles/tokens.css";
import "@/styles/global.css";

export const metadata: Metadata = {
  title: { default: "AI for People", template: "%s | AI for People" },
  description: "A research tool for studying how AI chatbots answer health questions.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <KeyboardFocusInView />
        {children}
      </body>
    </html>
  );
}
