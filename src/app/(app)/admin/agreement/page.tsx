import type { Metadata } from "next";

import { type PageProps, serverScreen } from "@/lib/screen.server";

import { agreementScreen } from "./screen";

export const metadata: Metadata = { title: "Agreement" };

export default function AgreementPage(props: PageProps) {
  return serverScreen(agreementScreen, props);
}
