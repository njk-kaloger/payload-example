import type { Access, SanitizedConfig } from "payload";
import { expect, it } from "vitest";

import { JOBS_SLUG } from "../close-jobs";
import { MIGRATIONS_SLUG } from "../close-migrations";
import { ownPreferencesOnly, PREFERENCES_SLUG } from "../close-preferences";
import { closeDefaultAccess } from "./index";

it("states access on every collection Payload adds, leaving none at its default", () => {
  // `payload.config.ts` applies this to the built config, so deleting that call
  // or one of the three below fails here rather than reopening it unseen.
  const collection = ({ slug }: { slug: string }) => ({
    access: {} as Record<string, Access>,
    slug,
  });
  const migrations = collection({ slug: MIGRATIONS_SLUG });
  const preferences = collection({ slug: PREFERENCES_SLUG });
  const jobs = collection({ slug: JOBS_SLUG });
  const users = collection({ slug: "users" });
  const config = {
    collections: [users, jobs, migrations, preferences],
    jobs: { enabled: true },
  };

  const closed = closeDefaultAccess({
    config: config as unknown as SanitizedConfig,
  });
  const anybody = {
    req: { user: { id: 1 } },
  } as unknown as Parameters<Access>[0];

  expect(closed).toBe(config);
  for (const operation of ["create", "read", "update", "delete"]) {
    expect(`${operation}: ${migrations.access[operation]?.(anybody)}`).toBe(
      `${operation}: false`,
    );
    expect(`${operation}: ${jobs.access[operation]?.(anybody)}`).toBe(
      `${operation}: false`,
    );
  }
  expect({
    create: preferences.access.create,
    update: preferences.access.update,
  }).toEqual({
    create: ownPreferencesOnly,
    update: ownPreferencesOnly,
  });
  // A collection of ours is left exactly as its own file states it.
  expect(users.access).toEqual({});
});
