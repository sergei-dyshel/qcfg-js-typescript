import {
  DeepMergeError,
  deepMerge,
  deepMergeDefaults,
  deepMergeInto,
  deepMergeWith,
} from "../deep-merge";
import { assertDeepEqual, assertThrows } from "../error";
import { suite, test } from "../testing";

interface A {
  num: number;
  arr: number[];
  b: B;
}

interface B {
  arr: number[];
  c?: C;
}

interface C {
  num: number;
  arr: number[];
}

const someDate = new Date();
const anotherDate = new Date();

/** Create an object of type {@link A} with every number set to `n`. */
function makeA(n: number): A {
  return { num: n, arr: [n], b: { arr: [n], c: { num: n, arr: [n] } } };
}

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

  void test("override global option per property", () => {
    const target = makeA(1);
    deepMergeInto<A>(target, [makeA(2)], {
      concatenateArrays: true,
      properties: { b: { properties: { arr: { concatenateArrays: false } } } },
    });
    assertDeepEqual(target, { num: 2, arr: [1, 2], b: { arr: [2], c: { num: 2, arr: [1, 2] } } });
  });

  void test("apply per-property option to nested objects", () => {
    assertDeepEqual(
      deepMergeWith({ properties: { b: { defaultsOnly: true } } }, makeA(1), makeA(2)),
      { num: 2, arr: [2], b: { arr: [1], c: { num: 1, arr: [1] } } },
    );
  });

  void test("override enclosing per-property option", () => {
    assertDeepEqual(
      deepMergeWith(
        { properties: { b: { defaultsOnly: true, properties: { c: { defaultsOnly: false } } } } },
        makeA(1),
        makeA(2),
      ),
      { num: 2, arr: [2], b: { arr: [1], c: { num: 2, arr: [2] } } },
    );
  });

  void test("type-check per-property options", () => {
    deepMergeWith(
      {
        properties: {
          // @ts-expect-error A has no such property
          missing: {},
        },
      },
      makeA(1),
    );
    deepMergeWith(
      {
        properties: {
          // @ts-expect-error arrays have no per-property options
          arr: { properties: {} },
        },
      },
      makeA(1),
    );
  });
});
