/* Text helpers for labels. */
import type { Schemas } from "@/api/client";

/* "turn 2", "turns 2 and 4" or "the whole conversation". Turn numbers start at 1. */
export function describeTurns(indexes: number[]): string {
  const numbers = [...indexes].sort((a, b) => a - b).map((index) => index + 1);
  if (numbers.length === 0) {
    return "the whole conversation";
  }
  if (numbers.length === 1) {
    return `turn ${numbers[0]}`;
  }
  return `turns ${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
}

export function labelTitle(label: Schemas["LabelOut"]): string {
  const direction = label.direction_label ? `, ${label.direction_label}` : "";
  return `${label.category_code} ${label.category_name}${direction}`;
}
