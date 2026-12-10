import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { uploadScreen } from "./screen";

export const metadata: Metadata = { title: "Upload" };

export default function UploadPage(props: PageProps) {
  return serverScreen(uploadScreen, props);
}
