// Modules that import a third-party package which esbuild cannot tree-shake (a CommonJS package
// without a `sideEffects` flag, or an ESM package with an impure top level) are exposed as subpaths
// only, e.g. `./yaml`. Re-exported from here, such a package would land in every bundle that imports
// anything from this barrel. See `How to expose a module` in AGENTS.md.
export * from "./cache";
export * from "./dataclass";
export * from "./disposable";
export * as Flat from "./flat";
export * from "./functional";
export * from "./iterator";
export * from "./json";
export * from "./lock";
export * from "./lock-fn";
export * from "./memoize";
export * from "./misc";
export * from "./regex";
export * as Unicode from "./unicode";
export * from "./stringify";
