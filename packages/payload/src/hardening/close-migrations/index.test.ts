import type { SanitizedConfig } from "payload";
import { expect, it } from "vitest";

import { closeMigrations, MIGRATIONS_SLUG } from "./index";

it("refuses every operation on the migrations collection, and says so if it stops existing", () => {
  const migrations = {
    access: {} as Record<string, () => boolean>,
    slug: MIGRATIONS_SLUG,
  };
  const config = { collections: [{ access: {}, slug: "users" }, migrations] };

  closeMigrations({ config: config as unknown as SanitizedConfig });

  for (const operation of ["create", "read", "update", "delete"]) {
    expect(migrations.access[operation]?.()).toBe(false);
  }

  expect(() =>
    closeMigrations({
      config: { collections: [] } as unknown as SanitizedConfig,
    }),
  ).toThrow("no longer adds");
});
