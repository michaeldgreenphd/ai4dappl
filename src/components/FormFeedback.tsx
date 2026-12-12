"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";

import { errorMessage } from "@/api/client";

import styles from "./FormFeedback.module.css";

export type Repair = readonly [id: string, instruction: string];
type Problem = { message: string; repairs: Repair[] };
type Fields = Record<string, Repair>;

function Summary({ problem }: { problem: Problem | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (problem) ref.current?.focus();
  }, [problem]);
  if (!problem) return null;
  return (
    <div ref={ref} role="alert" tabIndex={-1} className={`notice notice-error ${styles.summary}`}>
      <p>{problem.message}</p>
      {problem.repairs.length > 0 && (
        <ul>
          {problem.repairs.map(([id, instruction]) => (
            <li key={id}><a className="target" href={`#${id}`}>{instruction}</a></li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Include only locations that the form knows and displays. Never echo the input
// attached to a validation error, or treat a service outage as a field error.
export function useFormFeedback() {
  const [problem, setProblem] = useState<Problem | null>(null);
  const clear = () => setProblem(null);
  const report = (message: string, ...repairs: Repair[]) => setProblem({ message, repairs });

  function refused(
    result: { error?: unknown; response?: Response },
    fallback: string,
    fields: Fields,
    plain?: (message: string, status?: number) => Repair[],
    prefix = "",
  ) {
    const { error, response } = result;
    const message = errorMessage(error, fallback);
    const detail = error && typeof error === "object" && "detail" in error ? error.detail : null;
    const repairs = new Map<string, Repair>();
    const status = response?.status;
    if (status === undefined || status < 500) {
      if (Array.isArray(detail)) {
        for (const item of detail) {
          if (!Array.isArray(item?.loc)) continue;
          const path = item.loc.filter((part: unknown) => part !== "body").join(".");
          const field = Object.hasOwn(fields, path) ? fields[path] : undefined;
          if (field) {
            const [id, instruction] = field;
            repairs.set(id, [id, typeof item.msg === "string" ? `${instruction} ${item.msg}` : instruction]);
          }
        }
      } else {
        for (const repair of plain?.(message, status) ?? []) repairs.set(repair[0], repair);
      }
    }
    report(prefix + message, ...repairs.values());
  }

  // HTML still decides whether these controls are valid and blocks submission.
  // Collect the browser's messages once, at the first invalid control.
  function invalid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const controls = event.currentTarget.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      "input:invalid[id], textarea:invalid[id]",
    );
    if (event.target !== controls[0]) return;
    report("Check these fields before saving.", ...Array.from(controls, (control): Repair => [
      control.id,
      `${control.labels?.[0]?.textContent?.trim() ?? "Field"}. ${control.validationMessage}`,
    ]));
  }

  const repair = (id: string) => problem?.repairs.find(([target]) => id === target)?.[1];
  function field(id: string, hint?: string) {
    const invalid = Boolean(repair(id));
    return {
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? [hint, `${id}-repair`].filter(Boolean).join(" ") : hint,
    };
  }
  function note(id: string) {
    const text = repair(id);
    return text ? <span id={`${id}-repair`} className={styles.repair}>{text}</span> : null;
  }
  return { clear, report, refused, invalid, field, note, summary: <Summary problem={problem} /> };
}
