import { DeepMergeError, deepMerge, deepMergeDefaults, deepMergeWith } from "../deep-merge";
import { assertDeepEqual, assertThrows } from "../error";
import { suite, test } from "../testing";

const someDate = new Date();
const anotherDate = new Date();

void suite("deep-merge", () => {
  void test("override primitive property", () => {
    assertDeepEqual(deepMerge({ a: 1 }, { a: 2 }), { a: 2 });
  });

  void test("override property of non-plain object type", () => {
    assertDeepEqual(deepMerge({ date: someDate }, { date: anotherDate }), { date: anotherDate });
  });

  void test("override property of plain object type with non-plain ojbect", () => {
    assertThrows(() => deepMerge({ date: {} }, { date: someDate }), DeepMergeError);
  });

  void test("override with undefined", () => {
    assertDeepEqual(deepMerge({ a: 1 }, { a: undefined }), { a: 1 });
  });

  void test("override arrays", () => {
    assertDeepEqual(deepMerge({ a: [1, 2] }, { a: [3, 4] }), { a: [3, 4] });
  });

  void test("concatenate arrays", () => {
    assertDeepEqual(deepMergeWith({ concatenateArrays: true }, { a: [1, 2] }, { a: [3, 4] }), {
      a: [1, 2, 3, 4],
    });
  });

  void test("deep nested", () => {
    assertDeepEqual(
      deepMergeWith(
        { concatenateArrays: true },
        { outer: { a: [1, 2], date: someDate } },
        { outer: { a: [3, 4], date: anotherDate } },
      ),
      { outer: { a: [1, 2, 3, 4], date: anotherDate } },
    );
  });

  void test("no modifying source object", () => {
    const a1 = { a: { b: 1 } };
    const a2 = { a: { b: 2 } };
    const merged = deepMerge(a1, a2);
    assertDeepEqual(merged, { a: { b: 2 } });
    assertDeepEqual(a1, { a: { b: 1 } });
  });

  void test("no modifying source arrays", () => {
    const defaults = { a: [1] };
    deepMergeWith({ concatenateArrays: true }, defaults, { a: [2] });
    deepMergeWith({ concatenateArrays: true }, defaults, { a: [3] });
    assertDeepEqual(defaults, { a: [1] });
  });

  void test("assign defaults", () => {
    const target: any = { a: { b: 1 }, c: { b: undefined }, d: {} };
    const source: any = { a: { b: 2 }, c: { b: 3 }, d: { b: 1 } };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const merged = deepMergeDefaults(target, source);
    assertDeepEqual(merged, { a: { b: 1 }, c: { b: 3 }, d: { b: 1 } });
  });
});
