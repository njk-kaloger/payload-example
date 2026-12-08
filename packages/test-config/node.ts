import { defineConfig } from "vitest/config";

/**
 * The preset for packages whose tests have no DOM: plain functions, file
 * readers, guard tests. A package with a component spec uses `./react`, which
 * starts from this one.
 *
 * A package merges it with only what differs for it:
 *
 *   export default mergeConfig(node, { test: { include: [...] } })
 *
 * `mergeConfig` concatenates arrays, so a package's `include` adds to this one.
 */
export const node = defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    server: {
      deps: {
        /*
         * jest-dom's `vitest` entry calls `expect.extend` on whichever
         * `vitest` it imports. Loaded natively, it can resolve a different
         * copy from the consumer's, and the matchers land on a second
         * `expect`. Inlined, it goes through the running Vitest.
         */
        inline: ["@testing-library/jest-dom"],
      },
    },
  },
});
