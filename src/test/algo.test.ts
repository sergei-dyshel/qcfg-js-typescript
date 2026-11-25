import { binarySearch, binarySearchPred, topologicalSort } from "../algo";
import { lessCompare } from "../array";
import { assertDeepEqual, assertThrows, LoggableError } from "../error";
import { suite, test } from "../testing";

void suite("binary search", () => {
  void suite("predicate", () => {
    void suite("left", () => {
      void test("empty", () => {
        assertDeepEqual(
          -1,
          binarySearchPred([] as boolean[], (x) => x, "left"),
        );
      });

      void test("all false", () => {
        assertDeepEqual(
          1,
          binarySearchPred([false, false], (x) => x, "left"),
        );
      });

      void test("all true", () => {
        assertDeepEqual(
          -1,
          binarySearchPred([true, true], (x) => x, "left"),
        );
      });
    });

    void suite("right", () => {
      void test("empty", () => {
        assertDeepEqual(
          0,
          binarySearchPred([] as boolean[], (x) => x, "right"),
        );
      });

      void test("all false", () => {
        assertDeepEqual(
          2,
          binarySearchPred([false, false], (x) => x, "right"),
        );
      });

      void test("all true", () => {
        assertDeepEqual(
          0,
          binarySearchPred([true, true], (x) => x, "right"),
        );
      });
    });
  });

  void suite("number", () => {
    void suite("left", () => {
      void test("empty", () => {
        assertDeepEqual(-1, binarySearch([] as number[], 2.5, undefined, "left"));
      });

      void test("all bigger", () => {
        assertDeepEqual(-1, binarySearch([1, 2, 3], 0, undefined, "left"));
      });

      void test("all smaller", () => {
        assertDeepEqual(2, binarySearch([1, 2, 3], 4, undefined, "left"));
      });

      void test("midle", () => {
        assertDeepEqual(1, binarySearch([1, 2, 3], 2.5, undefined, "left"));
      });
    });

    void suite("right", () => {
      void test("empty", () => {
        assertDeepEqual(0, binarySearch([] as number[], 2.5, undefined, "right"));
      });

      void test("all bigger", () => {
        assertDeepEqual(0, binarySearch([1, 2, 3], 0, undefined, "right"));
      });

      void test("all smaller", () => {
        assertDeepEqual(3, binarySearch([1, 2, 3], 4, undefined, "right"));
      });

      void test("[1, 2, 3] value 2.5", () => {
        assertDeepEqual(2, binarySearch([1, 2, 3], 2.5, undefined, "right"));
      });
    });
  });
});

void suite("topological sort", () => {
  void test("empty", () => {
    assertDeepEqual([], topologicalSort([], dependencyCompare({})));
  });

  void test("chain ordered through nodes that compare equal", () => {
    // only direct dependencies, so "c" and "a" compare equal and are ordered through "b"
    const compare = dependencyCompare({ a: [], b: ["a"], c: ["b"] });
    assertDeepEqual(["a", "b", "c"], topologicalSort(["c", "a", "b"], compare));
  });

  void test("diamond", () => {
    const compare = dependencyCompare({ a: [], b: ["a"], c: ["a"], d: ["a", "b", "c"] });
    assertDeepEqual(["a", "c", "b", "d"], topologicalSort(["d", "c", "b", "a"], compare));
  });

  void test("unordered nodes keep their order", () => {
    assertDeepEqual(
      ["z", "y", "x"],
      topologicalSort(["z", "y", "x"], () => 0),
    );
  });

  void test("cycle", () => {
    const compare = dependencyCompare({ p: ["r"], q: ["p"], r: ["q"] });
    assertThrows(() => topologicalSort(["p", "q", "r"], compare), LoggableError);
  });
});

/**
 * Compare function of {@link topologicalSort} that puts each node after its listed dependencies.
 */
function dependencyCompare(dependencies: Record<string, string[]>) {
  return lessCompare((a: string, b: string) => dependencies[b].includes(a));
}
