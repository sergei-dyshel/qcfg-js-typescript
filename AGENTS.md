# Agent instructions for TypeScript development

This is the entry point (prompt) for AI agents when developing any TypeScript code in this monorepo. Read this file before writing or modifying TypeScript source.

For monorepo-wide instructions (build system, architecture, conventions), see the root [AGENTS.md](../../AGENTS.md). Also read dependency instructions:

- [packages/eslint-config/AGENTS.md](../eslint-config/AGENTS.md)
- [packages/prettier-config/AGENTS.md](../prettier-config/AGENTS.md)

## Running as a VSCode extension

- [ ] These rules apply when the agent runs inside a VSCode extension host (e.g., Claude Code's VSCode extension) and has access to live editor state and diagnostics:
- [ ]

- **Diagnostics — ignore "info" severity.** Only `error` and `warning` level diagnostics indicate real issues. `info` (and `hint`) entries are almost always cosmetic noise from spell-checkers (e.g. LTeX), prose linters, or styling suggestions — do not act on them, do not report them as problems, and do not edit code/text to silence them unless the user explicitly asks.
- When the harness surfaces post-edit diagnostics, filter the list down to `error` and `warning` before deciding whether to react.

## Package overview

`qcfg-js-typescript` (`@sergei-dyshel/typescript`) is the foundation library — pure TypeScript utilities usable in both browser and Node environments. All other packages in the monorepo depend on it.

Before adding a new utility function, check if it already exists here. Source modules are named after their topic (for example `datetime.ts`), so list `src/` and look for the matching one.

## TypeScript conventions

- All code is strict ESM (`"type": "module"`) with strict TypeScript (`strict: true`).
- Use the shared `tsconfig.json` exported by this package as the base for all dependent packages.
- Prefer pure functions and immutable patterns where practical.
- Use `zod` for runtime validation schemas (re-exported from this package).
- This package hosts **proxy modules** for environment-agnostic third-party packages (e.g., [`src/zod.ts`](src/zod.ts) wraps `zod` and friends). Leaf packages must import these symbols through the proxy, never directly from the third-party package — see the workspace-wide rule in the root [AGENTS.md](../../AGENTS.md) (`Third-party dependencies — proxy modules`).
- When writing test files, use the `*.test.ts` suffix and the testing utilities provided by this package — see [testing.md](docs/testing.md) for conventions and assertion helpers.
- **Map an array through an async callback with `mapAsync` from `@sergei-dyshel/typescript/array`, not `Promise.all(arr.map(...))`.** The two run the same, so one spelling keeps such code alike.
- When a change removes the last `await` from an `async` function (e.g. because an awaited callee became synchronous), drop the `async` keyword and any `await` at its call sites too. A now-awaitless `async` function passes `compile` but fails `lint` with `@typescript-eslint/require-await`, which is fatal since `lint` runs `--max-warnings=0`. The reverse also holds: adding an `await` inside a sync function requires marking it `async` and awaiting it at every call site.
- **Branch on every member of a union with a `switch` that names each member, not an `if`/`else` chain.** `@typescript-eslint/switch-exhaustiveness-check` inspects only `switch` statements, so a member added to the union later fails `lint` at every `switch` that misses it, while an `if`/`else` chain silently sends it down its last branch. A discriminator such as a command's `action` counts as much as a plain string union. A union whose members differ only in which fields are present, with no literal to switch on, is branched with `match` from `@sergei-dyshel/typescript/pattern`, one `.with({ field: P.number }, …)` arm per member, rather than a nested ternary over `"field" in value` tests, which reads worst at exactly the point where it decides the shape. When a `default:` may replace named cases is covered by `Enabling a new rule` in [packages/eslint-config/AGENTS.md](../eslint-config/AGENTS.md).
- **Read a regex capture group that may not take part in the match with `match.at(n)`, not `match[n]`.** Indexing a `RegExpExecArray` is typed `string`, since no package enables `noUncheckedIndexedAccess`, while a group of an unmatched alternative or an optional group is `undefined` at runtime. A `??` on the indexed form fails `lint` with `@typescript-eslint/no-unnecessary-condition`, and an `as string | undefined` cast fails with `no-unnecessary-type-assertion`. Dropping the `??` instead passes the build and hands `undefined` on as a `string`. `at` is typed `string | undefined`, so the fallback type-checks.
- **Test a flag that can be `false` with `flag === true` and `flag === undefined && fallback` separately, not with `flag ?? fallback`.** TypeScript narrows `flag` to `undefined` in the branch where `flag ?? fallback` is false ([microsoft/TypeScript#65402](https://github.com/microsoft/TypeScript/issues/65402)), so a later `flag === undefined` there fails `lint` with `@typescript-eslint/no-unnecessary-condition`, and dropping that check treats `false` as `undefined`.
- **Split a long regex that is hard to read into a union of short ones, one per form of the input, and match the input against each in turn.** Each short regex reads at a glance, and its capture groups all belong to the one form it matches. A single regex with an alternative per form leaves the groups of every alternative that did not match `undefined`, so the code after it has to merge them to tell which form it saw.

## Adding new code

- New utility modules go in `src/` with a descriptive filename matching the topic.
- Keep modules focused — one concept per file. If a module grows beyond ~300 lines, consider splitting.
- This package must remain environment-agnostic (no Node-specific or browser-specific APIs). Node utilities belong in `qcfg-js-node`.

### How to expose a module

Choose one of three styles based on the module's symbols. The goal is that **every imported symbol is unambiguous at the call site** — either by its name alone, or by a namespace/subpath qualifier.

1. **Re-export from `index.ts`** (flat top-level export) — for modules whose exported symbols already include the topic in their names, so they read clearly when imported bare.

   ```ts
   // src/index.ts
   export * from "./regex"; // exports e.g. `escapeRegex`
   ```

   Use when the symbols are few and self-descriptive (e.g., `escapeRegex`). Bad fit when the module exports a generic name such as `parse` — those collide and lose meaning without the topic.

1. **Re-export as a namespace from `index.ts`** — for topic-focused modules whose symbols are generic on their own but make sense under a namespace.

   ```ts
   // src/index.ts
   export * as Markdown from "./markdown"; // call sites: Markdown.parse(...)
   ```

   Use when the file deals with a specific topic (markdown, for example) and the symbols are short generic names. The namespace name supplies the missing context.

   **Package-local namespace wrappers do not require package-level entry points.** Namespace wrappers exposed as part of the package API must be re-exported through the package’s `index.ts`. Never expose such wrappers via a `package.json` subpath instead, with one exception: a wrapper over a module that imports a non-tree-shakeable package (see the rule on such imports below) is exposed only through a subpath, e.g. `./yargs`, so that the root barrel does not carry the package into every consumer.

   **Once a module has a `*-ns.ts` wrapper, every consumer must go through the namespace** — including files inside the same package, which import the wrapper by relative path (`import { Subprocess } from "./subprocess-ns"`) rather than the wrapped module (`import { run } from "./subprocess"`). The point of the wrapper is that a symbol reads the same at every call site, so a direct import of the wrapped module defeats it. Files predating the wrapper still import the raw module directly; they carry a `REFACTOR:` comment and should be converted when you next touch them.

   **A module reachable only as a namespace must not repeat the namespace name in its symbol names.** Every call site already carries the qualifier, so the topic belongs in the namespace and not in the symbol: `Subprocess.RunOptions`, not `Subprocess.SubprocessRunOptions`. Name symbols as if the namespace were an implicit prefix, and drop a redundant prefix from an existing symbol when you rename it. If the short name collides with something the module imports, alias the import (`type RunOptions as BaseRunOptions`) rather than restoring the prefix on the export. If the de-stuttered name is a global type (`Object`, `Function`, `Number`, …), the linter rejects it — `@typescript-eslint/no-wrapper-object-types` fires and lint runs with `--max-warnings=0`. Pick a short variant (`Obj`) rather than an eslint-disable. This applies only to modules exposed **solely** as a namespace — a module also imported bare needs self-descriptive names, per style 1 above.

   **Exception — the name narrows rather than echoes.** Keep the prefix when it identifies _which_ instance of the thing is meant, not merely the topic: `Syg.NoSygDir` is the syg git dir (not any directory) and `Git.DEFAULT_GIT_DIR` is `.git` (not some default dir), so both keep it. The test is whether dropping the prefix would broaden the meaning. When a name survives on these grounds, make the reason explicit in its JSDoc so the next reader doesn't re-open the question.

1. **Subpath export via `package.json` `exports`** — for larger modules or when callers should opt in explicitly.

   ```jsonc
   // package.json
   "exports": {
     "./error": "./src/error.ts" // one entry per module exposed this way
   }
   ```

   ```ts
   // call site
   import { assertDeepEqual } from "@sergei-dyshel/typescript/error";
   ```

   Use for sizable modules with many symbols, or where tree-shaking and explicit imports matter (e.g., `error`). Do **not** also re-export these from `index.ts` — pick one path per module to avoid duplicate import styles across the codebase.

When adding a new module, decide which of the three applies and wire it up accordingly. If unsure, prefer style 3 (subpath export) — it's the most explicit and easiest to refactor later.

**A module that imports a non-tree-shakeable package is exposed as a subpath (style 3) and never re-exported from `index.ts`.** A package is non-tree-shakeable when esbuild cannot prove its import harmless: a CommonJS package without `"sideEffects": false` in its `package.json`, or an ESM package whose entry runs statements at its top level. esbuild keeps such an import in every bundle that includes the importing module, used or not, and a barrel includes every module it re-exports, so one such import in a barrel member lands the package in every consumer of the barrel. Turning the module's own top-level values into functions does not change this: the import statement is the pin. Check the package's `package.json` (`type`, `main`, `sideEffects`) before adding a module to a barrel, or measure the module's load-time cost with a bare `import "./module"` stub built as an entry point: whatever stays in that bundle is paid by every importer of the module.

**Root barrel imports are the convenient default and stay so for small modules.** A heavy module, or a module that imports a heavy third-party package even when it is tree-shakeable, is exposed as a subpath instead, so that only its consumers pay for it.

**A module that `index.ts` re-exports must not call into a third-party package at its top level.** None of the foundation packages declares `sideEffects` in its `package.json`, so esbuild keeps every top-level call of every module a barrel re-exports, and everything those calls reach, in each bundle that imports anything from the barrel. Build such a value lazily, in a function. A `/* @__PURE__ */` annotation does not replace that: esbuild drops it before a tagged template, such as optique's `message` tag. It also leaves the call's arguments alone, so an annotated call whose argument is itself a property access or a call stays in the bundle.

## Error handling: `assert` vs `check`

Both live in `@sergei-dyshel/typescript/error` and both are assertion-style guards (throw on failed condition, narrow types via `asserts`). Choose by **who the failure message is for**:

- **`assert(condition, message)` / `assertNotNull(value, message)`** — for **programming invariants**: conditions that can only fail due to a bug. Surfaces as an unexpected internal error.
- **`check(condition, message)` / `checkNotNull(value, message)`** — for **user-facing preconditions**: conditions the user can react to (e.g. nothing selected, or a command invoked in the wrong context). Throws `NonCriticalError`, which the error-handling wrappers surface to the user as a short, non-intrusive notification and log as a warning — not as an error report. Both `checkNotNull` and `assertNotNull` are assertion functions returning `void` — write `const x = maybe; checkNotNull(x, …)` and use `x` afterwards; `const x = checkNotNull(maybe, …)` is `void` and fails with `TS2345`.

## Code patterns

- **`-ns` file suffix**: Files such as `subprocess-ns.ts` are namespace re-export wrappers (`export * as Subprocess from "./subprocess"`). Logic lives in the non-`-ns` file. See [`How to expose a module`](#how-to-expose-a-module) for the package-level re-export rule and its package-local exception. **When a `-ns.ts` wrapper exists for a module, always import the namespace from it (e.g., `import { Subprocess } from "./subprocess-ns"`) rather than importing symbols directly from the underlying module.** Do not create new `-ns.ts` files automatically. Always ask the user first if you think one is needed.
- **A value `namespace` is bundled whole.** esbuild never tree-shakes the IIFE a `namespace` compiles to, so every member, and everything a member reaches, stays in each bundle that includes the module. When a member reaches a third-party package or a heavy module of ours, write the members as a plain module and re-export it with `export * as Name from "./name"`: that form is tree-shaken per member and leaves the `Name.member` call sites unchanged. A namespace whose members only use the module's own code can stay.
- **Namespace + class merging**: A `namespace Foo` declares companion types (e.g., `Foo.When`) and module-level events immediately above `export class Foo`. The namespace augments the class's public API without adding statics. The merged `namespace` and `class` must have **identical visibility** (both `export` or both local) and the `namespace` must be declared **after** the class it merges with — otherwise `tsc` fails with `TS2440` ("Individual declarations in merged declaration must be all exported or all local") or "A namespace declaration cannot be located prior to a class or function with which it is merged". A local `namespace Foo` beside an `export class Foo` are two separate declarations, not a merge — the namespace's members are not reachable as `Foo.member` from another module.
- **An imported namespace/class collides with a local namespace of the same name.** Importing `Foo` from another module into a file that already declares a local `namespace Foo` fails with `TS2440` ("Import declaration conflicts with local declaration of 'Foo'"). Alias the import (`import { Foo as FooX }`) or import the specific member directly instead.
