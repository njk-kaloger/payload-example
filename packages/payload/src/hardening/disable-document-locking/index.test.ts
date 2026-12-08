import { buildConfig, type Config, type Plugin, sanitizeConfig } from "payload";
import { expect, it } from "vitest";

import {
  disableDocumentLocking,
  LOCKED_DOCUMENTS_SLUG,
  refuseDocumentLocks,
} from "./index";

/**
 * A config whose collections and global say nothing about locking, which Payload
 * reads as locking on, or ask for it outright. Built fresh each time, because
 * Payload's sanitizer changes what it is given.
 */
const declared = ({ plugins = [] }: { plugins?: Plugin[] } = {}): Config => ({
  collections: [
    { slug: "users", auth: true, fields: [] },
    { slug: "posts", fields: [{ name: "title", type: "text" }] },
    { slug: "drafts", fields: [], lockDocuments: { duration: 600 } },
  ],
  globals: [{ slug: "settings", fields: [{ name: "motto", type: "text" }] }],
  db: { init: () => ({}) } as never,
  plugins,
  secret: "test-secret",
});

/** Another plugin adding a collection and a global, as `tenancy` or a later one might. */
const adding =
  ({ slug }: { slug: string }): Plugin =>
  (config) => ({
    ...config,
    collections: [...(config.collections ?? []), { slug, fields: [] }],
    globals: [
      ...(config.globals ?? []),
      { slug: `${slug}-settings`, fields: [] },
    ],
  });

const slugsOf = (config: Awaited<ReturnType<typeof buildConfig>>) =>
  config.collections.map((collection) => collection.slug);

it("registers no locks collection, so nothing can write a lock", async () => {
  // The control: unchanged, Payload registers it for these collections.
  expect(slugsOf(await buildConfig(declared()))).toContain(
    LOCKED_DOCUMENTS_SLUG,
  );

  const built = await buildConfig(
    declared({ plugins: [disableDocumentLocking] }),
  );

  expect(slugsOf(built)).not.toContain(LOCKED_DOCUMENTS_SLUG);
  expect(built.globals.length).toBeGreaterThan(0);
  for (const entity of [...built.collections, ...built.globals]) {
    expect(`${entity.slug}: ${JSON.stringify(entity.lockDocuments)}`).toBe(
      `${entity.slug}: false`,
    );
  }
});

it("reaches what another plugin adds, wherever that plugin is listed", async () => {
  const built = await buildConfig(
    declared({
      plugins: [
        adding({ slug: "before" }),
        disableDocumentLocking,
        adding({ slug: "after" }),
      ],
    }),
  );

  expect(slugsOf(built)).not.toContain(LOCKED_DOCUMENTS_SLUG);
  const added = ["before", "before-settings", "after", "after-settings"].map(
    (slug) => {
      const entity = [...built.collections, ...built.globals].find(
        (each) => each.slug === slug,
      );
      return `${slug}: ${JSON.stringify(entity?.lockDocuments)}`;
    },
  );
  expect(added).toEqual([
    "before: false",
    "before-settings: false",
    "after: false",
    "after-settings: false",
  ]);
});

it("leaves the collections it is given as they declare themselves", async () => {
  const config = declared();
  const posts = config.collections?.find(
    (collection) => collection.slug === "posts",
  );

  await disableDocumentLocking(config);

  expect(posts).not.toHaveProperty("lockDocuments");
});

it("refuses a built config in which Payload registered the locks collection anyway", async () => {
  // Payload adds some collections itself while building, after every plugin has
  // run, such as the folders collection; one left lockable brings locking back.
  const locked = await sanitizeConfig(declared());

  expect(() => refuseDocumentLocks({ config: locked })).toThrow(
    LOCKED_DOCUMENTS_SLUG,
  );

  const unlocked = await buildConfig(
    declared({ plugins: [disableDocumentLocking] }),
  );
  expect(refuseDocumentLocks({ config: unlocked })).toBe(unlocked);
});
