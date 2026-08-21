import * as ajv from "ajv";
import jsonStableStringify from "json-stable-stringify";
import * as jsoncParser from "jsonc-parser";
import { isPlainObject } from "./object";
import type { PlainObject } from "./types";

export { Ajv } from "ajv";
export { ajv, jsoncParser, jsonStableStringify };

/**
 * True if the value is serializable to JSON.
 *
 * Only strings, booleans, finite numbers, `null`, arrays and plain objects (see
 * {@link isPlainObject}) qualify. Values that `JSON.stringify` accepts but mangles are rejected:
 * `undefined`, functions, symbols and symbol-keyed properties (all silently dropped),
 * `NaN`/`±Infinity`/`-0` (turned into `null`/`0`), `Map`/`Set` (turned into `{}`) and class
 * instances (lose their prototype). Circular structures and `bigint` are rejected as well, since
 * `JSON.stringify` throws on them.
 *
 * Values defining `toJSON` (`Date` and friends) are rejected too.
 */
export function isJsonSerializable(value: unknown): boolean {
  try {
    // `JSON.stringify` wraps the root value in `{ "": value }`, so the replacer vets the root value
    // as well, and throwing from it aborts the entire walk.
    JSON.stringify(value, function (this: PlainObject, key: string): unknown {
      // `toJSON` is applied before the replacer is called, so the replacer's own value argument may
      // already be transformed — read the original value from the holder object instead.
      const raw = this[key];
      switch (typeof raw) {
        case "string":
        case "boolean":
          return raw;
        case "number":
          if (!Number.isFinite(raw) || Object.is(raw, -0)) throw new TypeError(key);
          return raw;
        case "object":
          if (raw === null) return raw;
          if (!isPlainObject(raw) && !Array.isArray(raw)) throw new TypeError(key);
          if (Object.getOwnPropertySymbols(raw).length > 0) throw new TypeError(key);
          return raw;
        default: // undefined, function, symbol, bigint
          throw new TypeError(key);
      }
    });
    return true;
  } catch {
    return false;
  }
}

export function jsonDeepEqual(actual: unknown, expected: unknown) {
  return jsonStableStringify(actual) === jsonStableStringify(expected);
}

export interface ParseJsoncOptions
  // eslint-disable-next-line import/namespace
  extends jsoncParser.ParseOptions {
  /** Throw {@link JsonParseError} if any parse errors are encountered. */
  forbidErrors?: boolean;
}

/** Error thrown by {@link parseJsonc} when {@link ParseJsoncOptions.forbidErrors} is set. */
export class JsonParseError extends Error {
  constructor(
    message: string,
    public errors: jsoncParser.ParseError[],
  ) {
    super(message);
  }
}

/** Parse JSON-with-comments text, optionally throwing on parse errors. */
export function parseJsonc(text: string, options?: ParseJsoncOptions): unknown {
  const errors: jsoncParser.ParseError[] = [];
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const json = jsoncParser.parse(text, errors, options);
  if (errors.length > 0 && options?.forbidErrors)
    throw new JsonParseError("Errors occured while parsing JSON", errors);
  return json;
}

export class JsoncEditor {
  options: jsoncParser.ModificationOptions = {};
  json: any;

  constructor(public text: string) {
    this.parse();
  }

  modify(jsonPath: jsoncParser.JSONPath, value: unknown) {
    const edits = jsoncParser.modify(this.text, jsonPath, value, this.options);
    this.text = jsoncParser.applyEdits(this.text, edits);
    this.parse();
  }

  private parse() {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    this.json = jsoncParser.parse(this.text);
  }
}
