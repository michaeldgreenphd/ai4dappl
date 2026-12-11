/*
 * Locks for the mock backend of the demo build.
 *
 * The mock backend reads the whole demo state from localStorage, changes it
 * and writes it back. Two requests that overlap would both start from the
 * same copy, and the request that finishes later would write its copy over
 * the change of the other one. `alone` therefore runs one task at a time.
 * `tryHold` takes a lock without waiting for it.
 *
 * Where the browser has the Web Locks API, a lock also holds between two tabs
 * of the demo, and the browser gives it back when its tab closes or reloads.
 * Elsewhere a lock holds inside one tab only.
 */

function browserLocks(): LockManager | null {
  return typeof navigator !== "undefined" && navigator.locks ? navigator.locks : null;
}

/* Used without the Web Locks API: the last task of each name, and the names
 * of the locks that are held. */
const lastTask = new Map<string, Promise<unknown>>();
const held = new Set<string>();

/* Runs `task` when no other task of this name is running, and returns its
 * result. Tasks of one name run in the order in which they were given. */
export function alone<T>(name: string, task: () => Promise<T>): Promise<T> {
  const locks = browserLocks();
  if (locks !== null) {
    return locks.request(name, task) as Promise<T>;
  }
  const before = lastTask.get(name) ?? Promise.resolve();
  const run = before.then(task);
  // The next task starts after this one, whether this one failed or not.
  lastTask.set(
    name,
    run.catch(() => undefined),
  );
  return run;
}

/* Takes the lock of this name when nobody holds it. Returns the function that
 * gives the lock back, or null when it is held. It does not wait. Calling the
 * returned function more than once does nothing more. */
export function tryHold(name: string): Promise<(() => void) | null> {
  const locks = browserLocks();
  if (locks === null) {
    if (held.has(name)) {
      return Promise.resolve(null);
    }
    held.add(name);
    let mine = true;
    return Promise.resolve(() => {
      // A second call must not give back a lock that someone else took since.
      if (mine) {
        mine = false;
        held.delete(name);
      }
    });
  }
  return new Promise((resolve, reject) => {
    locks
      .request(name, { ifAvailable: true }, (lock) => {
        if (lock === null) {
          resolve(null);
          return undefined;
        }
        // The browser holds the lock until this promise is settled.
        return new Promise<void>((release) => resolve(release));
      })
      .catch(reject);
  });
}
