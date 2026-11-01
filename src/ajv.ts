/**
 * @file Proxy module for the `ajv` JSON schema validator.
 *
 *   Kept apart from the JSON helpers because `ajv` is a CommonJS package without a `sideEffects`
 *   flag: esbuild bundles it into every consumer of a module that imports it, used or not, so it
 *   must not sit in a module that the root barrel re-exports.
 */

import * as ajv from "ajv";
import { Ajv } from "ajv";

export { ajv, Ajv };
