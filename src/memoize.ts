import { AsyncCache } from "./cache";
import { jsonStableStringify } from "./json";
import { DefaultMapAdapter, MapAdapter } from "./map";
import type { Awaitable } from "./types";

/**
 * Memoize async function.
 */
export function memoizeAsync<V, F extends (...args: any[]) => Awaitable<V>>(func: F): F {
  const cache = new AsyncCache<Parameters<F>, V>((params) => func(...params), {
    map: new MapAdapter((params) => jsonStableStringify(params)),
  });
  return ((...args: Parameters<F>) => cache.get(args)) as F;
}

/**
 * Memoize values returned by function.
 *
 * NOTE: function arguments must be JSON-stringifiable for this to work
 */
export function memoize<F extends (...args: any[]) => unknown>(func: F): F;

export function memoize<V>(func: (...args: any[]) => V) {
  const cache = new DefaultMapAdapter<any[], V, string>(
    JSON.stringify,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    (args) => func(...args),
  );
  return (...args: any[]) => cache.get(args);
}

export function memoizeWithExc<F extends (...args: any[]) => unknown>(
  exc: new () => Error,
  func: F,
): F;

/**
 * Like {@link memoize} but also remembers thrown exceptions of given type.
 *
 * If memoized function threw exception for certain combination of arguments, next time it's called
 * with these arguments the saved exception will be thrown automatically.
 */
export function memoizeWithExc<E, V>(exc: new () => E, func: (...args: any[]) => V) {
  const cache = new DefaultMapAdapter<any[], V | E, string>(JSON.stringify, (args) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      return func(...args);
    } catch (err) {
      if (err instanceof exc) {
        return err;
      }
      throw err;
    }
  });
  return (...args: any[]) => {
    const val = cache.get(args);
    if (val instanceof exc) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw val;
    }
    return val;
  };
}

/**
 * Memoize values returned by function by its first argument, an object held weakly.
 *
 * NOTE: the other arguments are not part of the key, so the value must depend on them only through
 * the first one.
 */
export function memoizeWeak<K extends object, A extends unknown[], V>(
  func: (key: K, ...args: A) => V,
): (key: K, ...args: A) => V {
  const cache = new WeakMap<K, V>();
  return (key, ...args) => {
    // the stored value can be `undefined`
    if (cache.has(key)) return cache.get(key) as V;
    const value = func(key, ...args);
    cache.set(key, value);
    return value;
  };
}
