import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { reviewScreen } from "./screen";

export const metadata: Metadata = { title: "Review a conversation" };

export default function ReviewPage(props: PageProps) {
  return serverScreen(reviewScreen, props);
}
