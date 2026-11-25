/**
 * @file Various algorithms
 */

import { numberCompare } from "./array";
import { LoggableError } from "./error";
import type { Awaitable } from "./types";

/**
 * Binary search last index not satisfying predicate or first index specifying it
 *
 * Assumes that array elements are ordered as `[false, false, ....false, true, ..., true]`
 *
 * `mode` determines how to act when there is no exact match.
 *
 * In `left` mode return LARGEST index NOT satisfying predicate. If all elements satisfy (or empty),
 * return -1.
 *
 * In `right` mode return SMALLEST index satisfying predicate, if all elements satisfy (or empty),
 * return `array.length`.
 */
export function binarySearchPred<T>(
  arr: ReadonlyArray<T>,
  predicate: (_: T) => boolean,
  mode: "left" | "right",
): number {
  let [left, right] = mode === "left" ? [-1, arr.length - 1] : [0, arr.length];
  while (left < right) {
    const mid = (mode === "left" ? Math.ceil : Math.floor)((left + right) / 2);
    const satisfies = predicate(arr[mid]);

    switch (mode) {
      case "left":
        if (satisfies) right = mid - 1;
        else left = mid;
        break;
      case "right":
        if (satisfies) right = mid;
        else left = mid + 1;
    }
  }
  return left;
}

/**
 * Async version {@link binarySearchPred}
 */
export async function binarySearchPredAsync<T>(
  arr: ReadonlyArray<T>,
  predicate: (_: T) => Awaitable<boolean>,
  mode: "left" | "right",
): Promise<number> {
  let [left, right] = mode === "left" ? [-1, arr.length - 1] : [0, arr.length];
  while (left < right) {
    const mid = (mode === "left" ? Math.ceil : Math.floor)((left + right) / 2);
    const satisfies = await predicate(arr[mid]);

    switch (mode) {
      case "left":
        if (satisfies) right = mid - 1;
        else left = mid;
        break;
      case "right":
        if (satisfies) right = mid;
        else left = mid + 1;
    }
  }
  return left;
}

/**
 * Binary search value and return its index.
 *
 * Assumes array is sorted in non-strictly increasing order.
 *
 * `mode` determines how to act when there is no exact match.
 *
 * In `left` mode return LARGEST `i` so that `a[i] <= value`. If `a[0] > value` (or empty), return
 * `-1`.
 *
 * In `right` mode return SMALLEST `i` so that `a[i] >= value`. If `a[n-1] < value` (or empty),
 * return `array.length`.
 */
export function binarySearch<T>(
  array: ReadonlyArray<T>,
  value: T,
  compare = numberCompare,
  mode: "left" | "right",
): number {
  return binarySearchPred(
    array,
    mode === "left" ? (x) => !(compare(x, value) <= 0) : (x) => compare(x, value) >= 0,
    mode,
  );
}

/**
 * Sort nodes so that `compare(a, b)` is never positive for `a` before `b`, failing on a cycle.
 *
 * Unlike for {@link Array.sort}, `0` means only that neither node must come before the other, so two
 * nodes that compare equal can still be ordered through a third one. Such nodes keep their order in
 * `nodes`, unless their dependencies require otherwise.
 */
export function topologicalSort<T>(nodes: readonly T[], compare: (a: T, b: T) => number): T[] {
  /** Indexes of the nodes that must come after each node. */
  const successors = nodes.map((): number[] => []);
  /** Number of the nodes not sorted yet that must come before each node. */
  const predecessorCounts = nodes.map(() => 0);
  for (let i = 0; i < nodes.length; i++)
    for (let j = i + 1; j < nodes.length; j++) {
      const order = compare(nodes[i], nodes[j]);
      if (order === 0) continue;
      const [before, after] = order < 0 ? [i, j] : [j, i];
      successors[before].push(after);
      predecessorCounts[after]++;
    }

  const sorted: T[] = [];
  /** Indexes of the nodes not sorted yet, in their input order. */
  const remaining = new Set(nodes.keys());
  while (remaining.size > 0) {
    // the first node in input order that can come next, so that unordered nodes keep their order
    const next = [...remaining].find((index) => predecessorCounts[index] === 0);
    if (next === undefined)
      throw new LoggableError("Dependency cycle", {
        data: [[...remaining].map((index) => nodes[index])],
      });
    remaining.delete(next);
    sorted.push(nodes[next]);
    for (const after of successors[next]) predecessorCounts[after]--;
  }
  return sorted;
}
