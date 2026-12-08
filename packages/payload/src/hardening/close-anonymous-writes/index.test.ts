import type { Access, SanitizedConfig } from "payload";
import { expect, it, vi } from "vitest";

import { closeAnonymousWrites } from "./index";

const argsFor = ({ user }: { user: unknown }) =>
  ({ req: { user } }) as unknown as Parameters<Access>[0];

it("refuses anonymous writes on every collection, and defers to its own rule when signed in", () => {
  const everybody = vi.fn(() => true);
  const pages = {
    access: { create: everybody, delete: everybody, update: everybody },
    slug: "pages",
  };
  const users = {
    access: { create: everybody, delete: everybody, update: everybody },
    slug: "users",
  };
  const config = { collections: [pages, users], globals: [] };

  const closed = closeAnonymousWrites({
    config: config as unknown as SanitizedConfig,
  });

  expect(closed).toBe(config);
  expect(everybody).not.toHaveBeenCalled();
  for (const collection of [pages, users]) {
    for (const operation of ["create", "update", "delete"] as const) {
      const rule = collection.access[operation] as Access;
      expect(
        `${collection.slug} ${operation}: ${rule(argsFor({ user: null }))}`,
      ).toBe(`${collection.slug} ${operation}: false`);
      expect(rule(argsFor({ user: { id: 1 } }))).toBe(true);
    }
  }
  expect(everybody).toHaveBeenCalledTimes(6);
});

it("leaves read alone, and refuses a write with no rule of its own", () => {
  const read = () => true;
  const media = { access: { read } as Record<string, Access>, slug: "media" };

  closeAnonymousWrites({
    config: { collections: [media], globals: [] } as unknown as SanitizedConfig,
  });

  expect(media.access.read).toBe(read);
  expect(media.access.create(argsFor({ user: { id: 1 } }))).toBe(false);
});

it("refuses anonymous updates on every global, and defers to its own rule when signed in", () => {
  const everybody = vi.fn(() => true);
  const read = () => true;
  const headerNav = {
    access: { read, update: everybody } as Record<string, Access>,
    slug: "header-nav",
  };

  closeAnonymousWrites({
    config: {
      collections: [],
      globals: [headerNav],
    } as unknown as SanitizedConfig,
  });

  expect(headerNav.access.read).toBe(read);
  expect(headerNav.access.update(argsFor({ user: null }))).toBe(false);
  expect(everybody).not.toHaveBeenCalled();
  expect(headerNav.access.update(argsFor({ user: { id: 1 } }))).toBe(true);
});
