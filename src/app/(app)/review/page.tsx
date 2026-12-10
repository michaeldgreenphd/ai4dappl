import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { reviewQueueScreen } from "./screen";

export const metadata: Metadata = { title: "Review" };

export default function ReviewQueuePage(props: PageProps) {
  return serverScreen(reviewQueueScreen, props);
}
