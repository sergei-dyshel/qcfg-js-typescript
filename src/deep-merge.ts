import { AssertionError } from "./error";
import { isPlainObject } from "./object";

export class DeepMergeError extends AssertionError {}

/** Options of {@link deepMergeInto} and {@link deepMergeWith}. */
export interface DeepMergeOptions<T> {
  /** Only assign defaults, i.e. merge into missing (undefined) target values. */
  defaultsOnly?: boolean;

  /** Concatenate arrays instead of overriding them. */
  concatenateArrays?: boolean;

  /** Per-property overrides of these options for the property's value and its nested objects. */
  properties?: T extends readonly unknown[]
    ? never
    : T extends object
      ? { [K in keyof T]?: DeepMergeOptions<NonNullable<T[K]>> }
      : never;
}

/**
 * Recursively merge source objects into target object.
 *
 * Rules for merging:
 *
 * - Arrays are overridden, or concatenated with {@link DeepMergeOptions.concatenateArrays}. An array
 *   taken from a source is copied, so concatenating into the target later leaves the source as is.
 * - Objects are merged recursively. A defined source value is assigned whether or not the target
 *   already has the key; an `undefined` source value is skipped, leaving the target's value in
 *   place.
 * - Options apply to nested objects too. {@link DeepMergeOptions.properties} overrides them for the
 *   value of a property and the objects nested in it. An option left undefined there is inherited
 *   from the enclosing object.
 */
export function deepMergeInto<T>(
  target: T,
  sources: (T | undefined)[],
  options?: DeepMergeOptions<T>,
) {
  DeepMergeError.assert(isPlainObject(target), "Merge target must be a plain object", target);
  // `properties` of a generic `T` cannot be indexed with a string key
  const untypedOptions: DeepMergeOptions<any> | undefined = options;
  for (const source of sources) {
    if (source === undefined) continue;
    if (target === source) throw new DeepMergeError("Can't merge into itself");
    DeepMergeError.assert(isPlainObject(source), "Merge source must be a plain object", source);
    for (const key in source) {
      const sourceVal = source[key];
      let targetVal = target[key];
      if (sourceVal === undefined) continue;
      const propertyOptions = untypedOptions?.properties?.[key];
      const keyOptions: DeepMergeOptions<any> = {
        defaultsOnly: propertyOptions?.defaultsOnly ?? untypedOptions?.defaultsOnly,
        concatenateArrays: propertyOptions?.concatenateArrays ?? untypedOptions?.concatenateArrays,
        properties: propertyOptions?.properties,
      };
      if (keyOptions.concatenateArrays && Array.isArray(targetVal) && Array.isArray(sourceVal)) {
        (targetVal as unknown[]).push(...(sourceVal as unknown[]));
      } else if (isPlainObject(sourceVal)) {
        if (targetVal === undefined) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          (target as any)[key] = targetVal = {};
        } else if (!isPlainObject(targetVal))
          throw new DeepMergeError("Can not merge plain object into non-plain object", sourceVal);
        deepMergeInto(targetVal, [sourceVal], keyOptions);
      } else {
        // source value is not a plain object, so just assign
        if (isPlainObject(targetVal))
          throw new DeepMergeError("Can not merge non-plain object into plain object", sourceVal);
        // copy arrays, or concatenating into the target later would modify the source
        const value = Array.isArray(sourceVal) ? [...(sourceVal as unknown[])] : sourceVal;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        if (targetVal === undefined || !keyOptions.defaultsOnly) (target as any)[key] = value;
      }
    }
  }
}

/**
 * Recursively merge multiple objects.
 *
 * See {@link deepMergeInto}.
 */
export function deepMerge<T>(...sources: (T | undefined)[]): T {
  return deepMergeWith({}, ...sources);
}

/** Like {@link deepMerge } but only merge missing values */
export function deepMergeDefaults<T>(...sources: (T | undefined)[]): T {
  return deepMergeWith({ defaultsOnly: true }, ...sources);
}

/**
 * Like {@link deepMerge} but with the given options, see {@link deepMergeInto}.
 */
export function deepMergeWith<T>(options: DeepMergeOptions<T>, ...sources: (T | undefined)[]): T {
  const target = {} as T;
  deepMergeInto(target, sources, options);
  return target;
}
