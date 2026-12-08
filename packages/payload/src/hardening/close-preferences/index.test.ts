import type { Access, SanitizedConfig } from "payload";
import { expect, it } from "vitest";

import {
  closePreferences,
  ownPreferencesOnly,
  PREFERENCES_SLUG,
} from "./index";

const ask = ({ user }: { user: { collection: string; id: number } | null }) =>
  ownPreferencesOnly({ req: { user } } as unknown as Parameters<Access>[0]);

it("confines a preference write to the rows you own", () => {
  // A constraint rather than a boolean, so it holds on a bulk update by `where`,
  // which could otherwise overwrite and take ownership of another user's row.
  expect(ask({ user: { collection: "users", id: 7 } })).toEqual({
    and: [
      { "user.value": { equals: 7 } },
      { "user.relationTo": { equals: "users" } },
    ],
  });
  expect(ask({ user: null })).toBe(false);
});

it("states both operations Payload leaves to its default, and says so if it stops", () => {
  const preferences = {
    access: {} as Record<string, unknown>,
    slug: PREFERENCES_SLUG,
  };
  const config = { collections: [{ access: {}, slug: "users" }, preferences] };

  closePreferences({ config: config as unknown as SanitizedConfig });

  expect(preferences.access.create).toBe(ownPreferencesOnly);
  expect(preferences.access.update).toBe(ownPreferencesOnly);

  // Payload pushes this collection in itself. If an upgrade stops doing that, or
  // renames it, this patch would silently protect nothing - so it refuses rather
  // than leaving a reader to believe the rule is applied.
  expect(() =>
    closePreferences({
      config: { collections: [] } as unknown as SanitizedConfig,
    }),
  ).toThrow("no longer adds");
});
