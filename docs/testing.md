# Writing tests

## Framework and structure

Tests use `node:test` via wrappers from `@sergei-dyshel/typescript/testing`. Test files live in `src/test/` within each package and are named `<module>.test.ts`.

```typescript
import { suite, test } from "@sergei-dyshel/typescript/testing";

void suite("suite-name", () => {
  void test("test name", async () => {
    /* ... */
  });
});
```

Always prefix `suite(...)` and `test(...)` calls with `void` to suppress floating-promise warnings.

## Assertions

Import from `@sergei-dyshel/typescript/error`:

- `assertDeepEqual(actual, expected)` — type-safe strict deep equality (both args must be same type)
- `assertRejects(asyncFn, ErrorClass?)` — verify async function rejects, optionally with specific error class
- `assertThrows(fn, ErrorClass?)` — same for sync functions
- `assert(condition, message, ...data)` — boolean assertion

## Async vs sync throws

`assertRejects(promise)` only catches **promise rejections** — i.e., an `async` function that throws _after_ its first `await`, or any function that returns a rejected promise. If the throw happens **synchronously inside the function body before any `await`**, it escapes the returned promise wrapper and bubbles up immediately. `assertRejects` will not catch it.

Concretely: a function declared `async function fn() { /* sync throw */ }` returns a rejected promise on a normal throw. But a function `fn(): Promise<T>` that calls another function which throws synchronously _before_ returning a promise (e.g. `const proc = spawn(...)` where `spawn` itself asserts), the throw is fully synchronous — `fn(...)` never even returns.

Rule of thumb when testing rejection:

- The error originates in code that runs **before** the first `await` of the function under test (input validation, synchronous setup) → use `assertThrows(() => fn(...), Pattern)`.
- The error originates **after** an `await` → use `assertRejects(fn(...), Pattern)`.

When in doubt, write the test once with `assertRejects` and run it. If it fails with "expected to reject" or an uncaught exception, switch to `assertThrows(() => fn(...))`.

## Running a single test file

```bash
cd packages/<package-name>
npx qcfg-build test src/test/<name>.test.ts
```

This is faster than `mise run test` for iterating on a single test file.

## Test timeouts

`qcfg-build test` passes `--test-timeout` to `node --test`, 60 seconds per test by default, so a test that hangs fails instead of blocking the run. Raise it with `--timeout <seconds>` for a test that legitimately runs longer, or disable it with `--timeout 0`. The timeout cancels the test itself, not child processes it spawned.

## Filesystem tests

For tests that need a temporary directory, use `testInDir` from the package's `../lib/testing`:

```typescript
import { testInDir } from "../lib/testing";

void test(
  "my fs test",
  testInDir(async () => {
    // process.cwd() is a clean temp directory
  }),
);
```

## Git tests

Every test that runs git **must** call `testConfigureGit()` (from the package's `../lib/testing`) at module level, next to `testConfigureLogging()`:

```typescript
import { testConfigureGit, testConfigureLogging } from "../lib/testing";

testConfigureLogging();
testConfigureGit();
```

Without it, git reads the developer's global (`~/.gitconfig`) and system-wide config, so test outcomes depend on the machine they run on. Real bugs this has hidden: a push relying on the user's `push.autoSetupRemote`, an assertion reading `core.abbrev` from the user's config rather than from anything the test set, and a repo created with `main` instead of `master` because a system config set `init.defaultBranch`.

Two consequences of the isolation:

- **Commit identity comes from environment variables** (`GIT_AUTHOR_*` / `GIT_COMMITTER_*`, set to `TEST_GIT_USER_NAME` / `TEST_GIT_USER_EMAIL`), because dropping the global config also drops the identity that normally lives there. Commits therefore work without any `user.name` config — but `git config --get user.name` does **not** see those variables. A test that reads the identity back as config must set it explicitly with `setUser()`.
- **Nothing is ignored by default.** Assertions on `git status` see everything the user's global gitignore would normally hide, which is usually what you want to assert on.

### Merge conflicts hang without a configured merge tool

If a test can reach `git mergetool` (any conflict path), configure a merge tool for the repo up front. With no `merge.tool` set, git picks whatever it finds installed — on macOS `opendiff`, a GUI — and waits for it to be closed, so the test **hangs instead of failing**. Point it at a command that fails immediately so an unexpected conflict surfaces as a failing git command:

```typescript
await git.setConfig("merge.tool", TOOL);
await git.setConfigCustom(`mergetool.${TOOL}.cmd`, "false"); // or a resolving command
await git.setConfigCustom(`mergetool.${TOOL}.trustExitCode`, true);
// otherwise a resolved conflict leaves <file>.orig behind as an untracked file
await git.setConfig("mergetool.keepBackup", false);
```

## Testing type-level constraints

To verify that invalid code produces a compile error, use `@ts-expect-error`. The annotation itself acts as the assertion — TypeScript will error if the next line is actually valid:

```typescript
await assertRejects(
  // @ts-expect-error description of the type error
  async () => await someCall(invalidArgs),
  ExpectedErrorClass,
);
```

**A `@ts-expect-error` directive accepts any error on the line after it, not only the one the test means.** A misspelled key on that line reports an unknown-property error, such as `TS2353`, which satisfies a directive written for `TS2322`, so the test passes without checking the constraint. Remove each directive for one `compile` run, check that its line reports the intended error code, then re-add the directive's exact line.

## Gotchas

- **Filesystem mtime precision**: When comparing file timestamps (`Date` objects from `stat`), truncate to whole seconds. Filesystem mtime can lose sub-second precision, causing flaky 1ms mismatches. Use fixed past dates (e.g. `new Date(2026, 3, 12, 14, 30, 0)`) instead of `Date.now()`-based values.
- **Look at existing tests**: Before writing a new test file, read 1–2 existing tests in the same `src/test/` directory to match the local patterns (imports, helpers, structure).
- **Async-local state across tests**: `node:test` runs each test in its own async context, so `enterWith()` on a module-level `AsyncLocalStorage` inside a test does not leak into later tests. Calling it at a test file's top level does — every test in the file then starts with that store.
