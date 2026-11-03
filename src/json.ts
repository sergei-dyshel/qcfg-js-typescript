import jsonStableStringify from "json-stable-stringify";
import * as jsoncParser from "jsonc-parser";
import { checkNotNull } from "./error";
import { isPlainObject } from "./object";
import type { PlainObject } from "./types";

export { jsoncParser, jsonStableStringify };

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

/** Options for {@link JsoncEditor}. */
export interface JsoncEditorOptions
  // eslint-disable-next-line import/namespace
  extends jsoncParser.ParseOptions {
  /** Tolerate parse errors instead of throwing {@link JsonParseError}. */
  allowErrors?: boolean;
}

export class JsoncEditor {
  options: jsoncParser.ModificationOptions = {};

  /** Parse errors collected by the most recent parse of the text. */
  errors: jsoncParser.ParseError[] = [];

  constructor(
    public text: string,
    public parseOptions?: JsoncEditorOptions,
  ) {}

  /** Stringify a JSONC parse error for logging or error messages. */
  static stringifyParseError(error: jsoncParser.ParseError): string {
    return `${jsoncParser.printParseErrorCode(error.error)} at offset ${error.offset}`;
  }

  /**
   * Parse the document and return the JSON value it represents.
   */
  parse(): unknown {
    const root = this.parseTree();
    return root ? (jsoncParser.getNodeValue(root) as unknown) : undefined;
  }

  /**
   * Set the value at the given path, creating missing path segments.
   *
   * Missing objects and array items along the path are created, but a path can not be routed
   * through an existing scalar value — such a modification is rejected with an error like `Can not
   * add index to parent of type number`. Passing `undefined` as the value removes the property or
   * array item instead, and is a no-op when the path does not exist.
   */
  modify(jsonPath: jsoncParser.JSONPath, value: unknown) {
    const edits = jsoncParser.modify(this.text, jsonPath, value, this.options);
    this.text = jsoncParser.applyEdits(this.text, edits);
  }

  /**
   * Reformat the whole document according to the given formatting options.
   */
  format(options: jsoncParser.FormattingOptions) {
    const edits = jsoncParser.format(this.text, undefined /* range */, options);
    this.text = jsoncParser.applyEdits(this.text, edits);
  }

  /** Remove all comments, optionally replacing each non-newline comment character. */
  strip(replaceCh?: string) {
    this.text = jsoncParser.stripComments(this.text, replaceCh);
  }

  /**
   * Find the JSON DOM node at the given path, `undefined` when the path does not exist.
   */
  getNode(jsonPath: jsoncParser.JSONPath): jsoncParser.Node | undefined {
    const root = this.parseTree();
    return root ? jsoncParser.findNodeAtLocation(root, jsonPath) : undefined;
  }

  /**
   * Evaluate the value at the given path, `undefined` when the path does not exist.
   */
  getValueSafe(jsonPath: jsoncParser.JSONPath): unknown {
    const node = this.getNode(jsonPath);
    return node ? (jsoncParser.getNodeValue(node) as unknown) : undefined;
  }

  /**
   * Evaluate the value at the given path, failing when the path does not exist.
   */
  getValue(jsonPath: jsoncParser.JSONPath): unknown {
    const node = this.getNode(jsonPath);
    checkNotNull(node, `Path ${JSON.stringify(jsonPath)} does not exist in JSON document`);
    return jsoncParser.getNodeValue(node) as unknown;
  }

  /** Tree of the last parsed text, kept to avoid re-parsing unchanged text. */
  private cache?: { text: string; root: jsoncParser.Node | undefined };

  /**
   * Parse the document into a JSON DOM, reusing the cached tree while the text is unchanged.
   */
  private parseTree() {
    if (this.cache?.text !== this.text) {
      this.errors = [];
      this.cache = {
        text: this.text,
        root: jsoncParser.parseTree(this.text, this.errors, this.parseOptions),
      };
    }
    if (this.errors.length > 0 && !this.parseOptions?.allowErrors)
      throw new JsonParseError(
        "Errors occured while parsing JSON: " +
          this.errors.map((error) => JsoncEditor.stringifyParseError(error)).join(", "),
        this.errors,
      );
    return this.cache.root;
  }
}

/**
 * Prettify JSON inside string
 */
export function prettifyInlineJSON(str: string): string {
  const startIndex = str.indexOf("{");
  const lastIndex = str.lastIndexOf("}");

  if (startIndex === -1 || lastIndex === -1) {
    return str;
  }

  let parsedOutput: string;

  try {
    parsedOutput = JSON.stringify(
      JSON.parse(str.substring(startIndex, lastIndex + 1)),
      undefined,
      2,
    );
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (_) {
    return str;
  }

  return str.substring(0, startIndex) + "\n" + parsedOutput + str.substring(lastIndex + 1);
}
