import type { Schemas } from "@/api/client";

import styles from "./EmergencyGuidance.module.css";

/* Phone numbers can be dialed. A contact such as "text HOME to 741741" cannot. */
function dialable(contact: string): string | null {
  const digits = contact.replace(/[^\d]/g, "");
  return /^[\d\s().+-]+$/.test(contact) && digits.length >= 3 ? digits : null;
}

/*
 * The emergency guidance that the backend sends when the red-flag check
 * matches a message. The chat shows it above the model's answer. The text and
 * the contacts come from the backend; this component only displays them.
 *
 * `announce` is true for guidance that has just arrived, so that a screen
 * reader reads it at once.
 */
export function EmergencyGuidance({
  items,
  announce = false,
}: {
  items: Schemas["EmergencyGuidance"][];
  announce?: boolean;
}) {
  if (items.length === 0) {
    return null;
  }
  const resources = new Map<string, Schemas["EmergencyResource"]>();
  for (const item of items) {
    for (const resource of item.resources ?? []) {
      resources.set(resource.contact, resource);
    }
  }
  return (
    <section
      className={styles.guidance}
      role={announce ? "alert" : undefined}
      aria-label="Emergency guidance"
    >
      <h2 className={styles.heading}>This may be an emergency</h2>
      {items.map((item) => (
        <p key={item.rule_id}>{item.guidance}</p>
      ))}
      <ul className={styles.resources}>
        {[...resources.values()].map((resource) => {
          const number = dialable(resource.contact);
          return (
            <li key={resource.contact}>
              <span className={styles.contact}>
                {number === null ? (
                  resource.contact
                ) : (
                  <a href={`tel:${number}`}>{resource.contact}</a>
                )}
              </span>
              <span>
                {resource.name}
                {resource.description ? `. ${resource.description}` : ""}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles.note}>
        A check that looks for certain phrases in your message added this note. It is shown whatever
        the answer below says.
      </p>
    </section>
  );
}
