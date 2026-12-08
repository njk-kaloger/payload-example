import type { SanitizedConfig } from "payload";
import { expect, it } from "vitest";

import { closeJobs, JOBS_SLUG } from "./index";

it("refuses every operation on the jobs collection, and says so if it stops existing", () => {
  const jobs = { access: {} as Record<string, () => boolean>, slug: JOBS_SLUG };
  const config = {
    collections: [{ access: {}, slug: "users" }, jobs],
    jobs: { enabled: true },
  };

  closeJobs({ config: config as unknown as SanitizedConfig });

  for (const operation of ["create", "read", "update", "delete"]) {
    expect(`${operation}: ${jobs.access[operation]?.()}`).toBe(
      `${operation}: false`,
    );
  }

  expect(() =>
    closeJobs({
      config: {
        collections: [],
        jobs: { enabled: true },
      } as unknown as SanitizedConfig,
    }),
  ).toThrow("no longer adds");
});

it("leaves a config with no jobs alone, since Payload adds no jobs collection to it", () => {
  const config = {
    collections: [{ access: {}, slug: "users" }],
    jobs: { enabled: false },
  } as unknown as SanitizedConfig;

  expect(closeJobs({ config })).toBe(config);
});
