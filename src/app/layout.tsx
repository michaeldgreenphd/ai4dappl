import type { Metadata } from "next";
import type { ReactNode } from "react";

import { KeyboardFocusInView } from "@/components/KeyboardFocusInView";
import { PRODUCT_NAME } from "@/lib/brand";

import "@fontsource-variable/source-sans-3/wght.css";
import "@/styles/tokens.css";
import "@/styles/global.css";

export const metadata: Metadata = {
  title: { default: PRODUCT_NAME, template: `%s | ${PRODUCT_NAME}` },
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
