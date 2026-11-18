/** Default length of an abbreviated git hash, see {@link gitShortHash}. */
export const GIT_HASH_SHORT_LEN = 8;

/**
 * Abbreviate a git hash to its first `length` hexadecimal digits.
 *
 * Unlike the `--abbrev` option of git commands, it does not check that the abbreviated hash is
 * unique in the repository.
 */
// REFACTOR: use it everywhere in the code
export function gitShortHash(hash: string, length = GIT_HASH_SHORT_LEN) {
  return hash.substring(0, length);
}

export function callIfDefined<T>(f: ((_: T) => T) | undefined, p: T): T {
  return f ? f(p) : p;
}

/**
 * Create value holder that initializes lazily, e.g. on first use
 */
export function lazyValue<T>(initialize: () => T): () => T {
  let value: T;
  return () => {
    value ??= initialize();
    return value;
  };
}
