/*
 * The locks of the mock backend (src/demo/locks.ts), with and without the Web
 * Locks API. The test environment has no Web Locks API, so a small stand-in
 * with the same calls is used for it. A browser's own implementation is not
 * tested here.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { alone, tryHold } from "@/demo/locks";

type Callback = (lock: { name: string } | null) => unknown;

/* A stand-in for navigator.locks: exclusive locks, in the order of the requests. */
function standInLocks() {
  const held = new Set<string>();
  const waiting = new Map<string, (() => void)[]>();
  return {
    async request(name: string, second: { ifAvailable?: boolean } | Callback, third?: Callback) {
      const callback = (third ?? second) as Callback;
      const options = third === undefined ? {} : (second as { ifAvailable?: boolean });
      if (held.has(name)) {
        if (options.ifAvailable) {
          return callback(null);
        }
        await new Promise<void>((resolve) => {
          waiting.set(name, [...(waiting.get(name) ?? []), resolve]);
        });
      }
      held.add(name);
      try {
        return await callback({ name });
      } finally {
        const next = waiting.get(name)?.shift();
        if (next === undefined) {
          held.delete(name);
        } else {
          next();
        }
      }
    },
  };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let lockName = 0;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([
  ["with the Web Locks API", true],
  ["without the Web Locks API", false],
])("demo locks %s", (_title, webLocks) => {
  const name = () => {
    if (webLocks) {
      vi.stubGlobal("navigator", { locks: standInLocks() });
    }
    lockName += 1;
    return `test-lock-${lockName}`;
  };

  it("runs the tasks of one name one after another, in their order", async () => {
    const lock = name();
    const seen: string[] = [];
    const task = (label: string, ms: number) => async () => {
      seen.push(`${label} starts`);
      await pause(ms);
      seen.push(`${label} ends`);
      return label;
    };
    const results = await Promise.all([
      alone(lock, task("first", 20)),
      alone(lock, task("second", 1)),
      alone(lock, task("third", 1)),
    ]);
    expect(results).toEqual(["first", "second", "third"]);
    expect(seen).toEqual([
      "first starts",
      "first ends",
      "second starts",
      "second ends",
      "third starts",
      "third ends",
    ]);
  });

  it("runs the next task after a task that failed", async () => {
    const lock = name();
    const failed = alone(lock, async () => {
      throw new Error("synthetic failure");
    });
    const next = alone(lock, async () => "next");
    await expect(failed).rejects.toThrow("synthetic failure");
    await expect(next).resolves.toBe("next");
  });

  it("gives a lock to one holder at a time, without waiting", async () => {
    const lock = name();
    const giveBack = await tryHold(lock);
    expect(giveBack).not.toBeNull();
    expect(await tryHold(lock)).toBeNull();

    giveBack?.();
    await pause(0);
    const second = await tryHold(lock);
    expect(second).not.toBeNull();
    // A second call of the first holder does not give back the lock of the second.
    giveBack?.();
    await pause(0);
    expect(await tryHold(lock)).toBeNull();
    second?.();
  });

  it("does not make a task wait for a lock of another name", async () => {
    const lock = name();
    const giveBack = await tryHold(`${lock}-answer`);
    await expect(alone(lock, async () => "ran")).resolves.toBe("ran");
    giveBack?.();
  });
});
