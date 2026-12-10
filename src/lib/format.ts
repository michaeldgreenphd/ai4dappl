/* Small text helpers shared by pages. */

/* Picks the singular or the plural form for a count. */
export function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm;
}

/* Formats a share between 0 and 1 as a whole percent, or says that there is none. */
export function percent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Not available";
  }
  return `${Math.round(value * 100)}%`;
}

/* Formats an ISO timestamp as a short local date and time. */
export function dateTime(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
