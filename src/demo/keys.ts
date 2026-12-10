/*
 * Names that the demo shares between the mock backend and the interface.
 * This file imports nothing, so a component can use it without loading the
 * fixtures.
 */

/* The localStorage key that holds every change made in the demo. */
export const STORAGE_KEY = "afp-demo-state";

/* Deletes every change made in the demo. The next request starts from the
 * bundled fixtures again. */
export function resetDemoData(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}
