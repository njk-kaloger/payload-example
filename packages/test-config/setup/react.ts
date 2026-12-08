/**
 * Setup for packages whose tests render React with Testing Library. The
 * `./react` preset names it in `setupFiles`.
 *
 * A package using it also imports this module from a `vitest.d.ts`, so its own
 * `tsc` sees jest-dom's matchers and `toHaveNoViolations` on `expect`.
 */
import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import type { AxeResults } from "axe-core";
import { afterEach, expect } from "vitest";

// Testing Library cleans up by itself only when Vitest's globals are on, and they are not.
afterEach(() => {
  cleanup();
});

const describeViolations = ({ violations }: AxeResults) =>
  violations
    .map(
      ({ id, impact, help, nodes }) =>
        `  ${id} (${impact}): ${help}\n${nodes.map(({ html }) => `    ${html}`).join("\n")}`,
    )
    .join("\n");

/** For `./axe`'s results: fails listing each violated rule and the elements breaking it. */
expect.extend({
  toHaveNoViolations(results: AxeResults) {
    const count = results.violations.length;
    return {
      pass: count === 0,
      message: () =>
        count === 0
          ? "Expected accessibility violations, and axe found none."
          : `Expected no accessibility violations, and axe found ${count}:\n${describeViolations(results)}`,
    };
  },
});

declare module "vitest" {
  // Declaration merging needs Vitest's exact type parameters, so `T` stays though it is unused here.
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > {
    toHaveNoViolations(): R;
  }
}
