/** Subset of {@link Map} */
export interface MapLike<K, V> {
  clear: () => void;
  delete: (key: K) => boolean;
  get: (key: K) => V | undefined;
  has: (key: K) => boolean;
  set: (key: K, value: V) => this;
  readonly size: number;
  values(): IterableIterator<V>;
}

/**
 * Similar to {@link MapLike} but `get()` always returns a value.
 */
export type DefaultMapLike<K, V> = Omit<MapLike<K, V>, "get"> & {
  get: (key: K) => V;
};

/**
 * Allows mapping from arbitrary type by providing an adapter - function that converts from given
 * key type to key type that works with {@link Map}
 */
export class MapAdapter<K, V, A> implements MapLike<K, V> {
  private readonly map: Map<A, V>;

  constructor(private readonly adapter: (_: K) => A) {
    this.map = new Map<A, V>();
  }

  clear(): void {
    this.map.clear();
  }

  delete(key: K): boolean {
    return this.map.delete(this.adapter(key));
  }

  get(key: K): V | undefined {
    const a = this.adapter(key);
    return this.map.get(a);
  }

  has(key: K): boolean {
    return this.map.has(this.adapter(key));
  }

  set(key: K, value: V): this {
    this.map.set(this.adapter(key), value);
    return this;
  }

  get size(): number {
    return this.map.size;
  }

  values() {
    return this.map.values();
  }
}

export class UniversalMap<K, V, A> implements Map<K, V> {
  private readonly map = new Map<A, { key: K; value: V }>();

  constructor(private readonly adapter: (_: K) => A) {}

  clear(): void {
    this.map.clear();
  }

  delete(key: K): boolean {
    return this.map.delete(this.adapter(key));
  }

  get(key: K): V | undefined {
    const entry = this.map.get(this.adapter(key));
    if (entry) return entry.value;
    return;
  }

  has(key: K): boolean {
    return this.map.has(this.adapter(key));
  }

  set(key: K, value: V): this {
    this.map.set(this.adapter(key), { key, value });
    return this;
  }

  get size(): number {
    return this.map.size;
  }

  *entries(): MapIterator<[K, V]> {
    for (const entry of this.map.values()) yield [entry.key, entry.value];
  }

  *values(): MapIterator<V> {
    for (const entry of this.map.values()) yield entry.value;
  }

  *keys(): MapIterator<K> {
    for (const entry of this.map.values()) yield entry.key;
  }

  forEach(callbackfn: (value: V, key: K, map: Map<K, V>) => void, thisArg?: any): void {
    for (const entry of this.map.values()) callbackfn.call(thisArg, entry.value, entry.key, this);
  }

  [Symbol.iterator](): MapIterator<[K, V]> {
    return this.entries();
  }

  get [Symbol.toStringTag](): string {
    return new Map(this)[Symbol.toStringTag];
  }
}

/**
 * Extends {@link MapAdapter} with default factory function
 */
export class DefaultMapAdapter<K, V, A = string>
  extends MapAdapter<K, V, A>
  implements DefaultMapLike<K, V>
{
  constructor(
    adapter: (_: K) => A,
    protected readonly factory: V | ((key: K) => V),
  ) {
    super(adapter);
  }

  override get(key: K): V {
    // the stored value can be falsy, e.g. a memoized function that returned `undefined`
    if (this.has(key)) return super.get(key) as V;
    const val = this.factory instanceof Function ? this.factory(key) : this.factory;
    this.set(key, val);
    return val;
  }
}

/** Mapping with default values */
export class DefaultMap<K, V> extends Map<K, V> {
  /**
   * `factory` - either default value and function that receives key and returns a value
   */
  constructor(protected readonly factory: V | ((key: K) => V)) {
    super();
  }

  override get(key: K): V {
    // the stored value can be falsy, e.g. `false` set explicitly over a `true` default
    if (this.has(key)) return super.get(key) as V;
    const val = this.factory instanceof Function ? this.factory(key) : this.factory;
    this.set(key, val);
    return val;
  }
}
