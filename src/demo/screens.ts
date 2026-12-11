/*
 * The screens that the demo build renders in the browser. Each one is the
 * same function that the server page of the full application calls.
 */
import { adminOverviewScreen } from "@/app/(app)/admin/screen";
import { agreementScreen } from "@/app/(app)/admin/agreement/screen";
import { exportScreen } from "@/app/(app)/admin/export/screen";
import { modelsScreen } from "@/app/(app)/admin/models/screen";
import { resultsScreen } from "@/app/(app)/admin/results/screen";
import { safetyScreen } from "@/app/(app)/admin/safety/screen";
import { adminTaxonomyScreen } from "@/app/(app)/admin/taxonomy/screen";
import { uploadScreen } from "@/app/(app)/admin/upload/screen";
import { chatScreen } from "@/app/(app)/chat/screen";
import { consentScreen } from "@/app/(app)/chat/consent/screen";
import { conversationsScreen } from "@/app/(app)/conversations/screen";
import { labelingScreen } from "@/app/(app)/conversations/[id]/screen";
import { methodScreen } from "@/app/(app)/method/screen";
import { reviewQueueScreen } from "@/app/(app)/review/screen";
import { reviewScreen } from "@/app/(app)/review/[id]/screen";
import { taxonomyScreen } from "@/app/(app)/taxonomy/screen";
import { proposeScreen } from "@/app/(app)/taxonomy/propose/screen";
import type { Screen } from "@/lib/screen";

export const SCREENS = {
  admin: adminOverviewScreen,
  "admin-agreement": agreementScreen,
  "admin-export": exportScreen,
  "admin-models": modelsScreen,
  "admin-results": resultsScreen,
  "admin-safety": safetyScreen,
  "admin-taxonomy": adminTaxonomyScreen,
  "admin-upload": uploadScreen,
  chat: chatScreen,
  "chat-consent": consentScreen,
  conversations: conversationsScreen,
  "conversations-detail": labelingScreen,
  method: methodScreen,
  review: reviewQueueScreen,
  "review-detail": reviewScreen,
  taxonomy: taxonomyScreen,
  "taxonomy-propose": proposeScreen,
} satisfies Record<string, Screen>;

export type ScreenName = keyof typeof SCREENS;
