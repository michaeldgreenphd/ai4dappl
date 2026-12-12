import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { methodScreen } from "./screen";

export const metadata: Metadata = { title: "Method" };

export default function MethodPage(props: PageProps) {
  return serverScreen(methodScreen, props);
}
