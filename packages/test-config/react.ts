import reactPlugin from "@vitejs/plugin-react";
import { defineConfig, mergeConfig } from "vitest/config";

import { node } from "./node.ts";

/**
 * The preset for packages with component specs. Every test runs
 * in happy-dom, with jest-dom's matchers, Testing Library's cleanup and
 * `toHaveNoViolations` registered by `./setup/react`.
 *
 * happy-dom still has Node's APIs, so a guard test that reads files runs here
 * as well as under `./node`.
 */
export const react = mergeConfig(
  node,
  defineConfig({
    plugins: [reactPlugin()],
    test: {
      environment: "happy-dom",
      setupFiles: ["@repo/test-config/setup/react"],
    },
  }),
);
