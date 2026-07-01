import * as ajv from "ajv";
import jsonStableStringify from "json-stable-stringify";
import * as jsoncParser from "jsonc-parser";

export { Ajv } from "ajv";
export { ajv, jsoncParser, jsonStableStringify };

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
