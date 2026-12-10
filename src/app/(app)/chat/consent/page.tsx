import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { consentScreen } from "./screen";

export const metadata: Metadata = { title: "Consent" };

export default function ConsentPage(props: PageProps) {
  return serverScreen(consentScreen, props);
}
