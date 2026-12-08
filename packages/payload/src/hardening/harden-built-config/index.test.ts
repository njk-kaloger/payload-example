import type { SanitizedConfig } from "payload";
import { expect, it } from "vitest";

import { JOBS_SLUG } from "../close-jobs";
import { MIGRATIONS_SLUG } from "../close-migrations";
import { PREFERENCES_SLUG } from "../close-preferences";
import { LOCKED_DOCUMENTS_SLUG } from "../disable-document-locking";
import { findHardeningProblems } from "../find-hardening-problems";
import { hardenBuiltConfig } from "./index";

/** Payload states `read` and `delete` on its preferences itself: your own rows. */
const ownRows = ({ req }: { req: { user?: unknown } }) =>
  req.user ? { id: { equals: 1 } } : false;

/** A built config as Payload leaves it: its own collections at their defaults, ours open. */
const builtConfig = ({ extraSlugs = [] }: { extraSlugs?: string[] } = {}) =>
  ({
    collections: [
      { access: { create: () => true }, slug: "posts" },
      { access: {}, slug: JOBS_SLUG },
      { access: {}, slug: MIGRATIONS_SLUG },
      { access: { delete: ownRows, read: ownRows }, slug: PREFERENCES_SLUG },
      ...extraSlugs.map((slug) => ({ access: {}, slug })),
    ],
    globals: [{ access: { update: () => true }, slug: "settings" }],
    // Payload adds the jobs collection only when jobs are enabled.
    jobs: { enabled: true },
  }) as unknown as SanitizedConfig;

it("leaves a built config with no hardening problem, where it had one of every kind", async () => {
  const config = builtConfig();

  expect(await findHardeningProblems({ config })).toEqual(
    expect.arrayContaining([
      "posts: bulk edit is on (closeBulkEdit)",
      "posts: create answers true to an anonymous request (closeAnonymousWrites)",
      'posts: update answers "no rule" to an anonymous request (closeAnonymousWrites)',
      "settings: update answers true to an anonymous request (closeAnonymousWrites)",
      `${JOBS_SLUG}: read is open to any signed-in user, Payload's default (closeDefaultAccess)`,
      `${MIGRATIONS_SLUG}: delete is open to any signed-in user, Payload's default (closeDefaultAccess)`,
      `${PREFERENCES_SLUG}: update is open to any signed-in user, Payload's default (closeDefaultAccess)`,
    ]),
  );

  expect(
    await findHardeningProblems({ config: hardenBuiltConfig({ config }) }),
  ).toEqual([]);
});

it("refuses a built config that registered the locks collection", () => {
  const config = builtConfig({ extraSlugs: [LOCKED_DOCUMENTS_SLUG] });

  expect(() => hardenBuiltConfig({ config })).toThrow(LOCKED_DOCUMENTS_SLUG);
});

it("names a registered locks collection as a problem", async () => {
  const config = builtConfig({ extraSlugs: [LOCKED_DOCUMENTS_SLUG] });

  expect(await findHardeningProblems({ config })).toContain(
    `${LOCKED_DOCUMENTS_SLUG} is registered: document locking is on (refuseDocumentLocks)`,
  );
});
