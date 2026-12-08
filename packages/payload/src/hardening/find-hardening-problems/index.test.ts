import type { SanitizedConfig } from "payload";
import { expect, it } from "vitest";

import { findHardeningProblems } from "./index";

const configOf = ({
  collections = [],
  globals = [],
}: {
  collections?: unknown[];
  globals?: unknown[];
}) => ({ collections, globals }) as unknown as SanitizedConfig;

const closed = {
  create: () => false,
  delete: () => false,
  update: () => false,
};

it("finds nothing on a closed collection and global", async () => {
  const config = configOf({
    collections: [{ access: closed, disableBulkEdit: true, slug: "posts" }],
    globals: [{ access: { update: () => false }, slug: "settings" }],
  });

  expect(await findHardeningProblems({ config })).toEqual([]);
});

it("names a rule that throws for an anonymous request as a problem", async () => {
  const boom = () => {
    throw new Error("no session");
  };
  const config = configOf({
    collections: [
      {
        access: { ...closed, create: boom },
        disableBulkEdit: true,
        slug: "posts",
      },
    ],
  });

  expect(await findHardeningProblems({ config })).toEqual([
    'posts: create answers "threw no session" to an anonymous request (closeAnonymousWrites)',
  ]);
});

it("checks only update on a global, and names one that is open", async () => {
  const config = configOf({
    globals: [{ access: { update: () => true }, slug: "settings" }],
  });

  expect(await findHardeningProblems({ config })).toEqual([
    "settings: update answers true to an anonymous request (closeAnonymousWrites)",
  ]);
});

it("counts an absent read rule on a Payload-added collection as open to a signed-in user", async () => {
  const config = configOf({
    collections: [
      {
        access: {
          create: () => false,
          delete: () => false,
          update: () => false,
        },
        disableBulkEdit: true,
        slug: "payload-kv",
      },
    ],
  });

  expect(await findHardeningProblems({ config })).toEqual([
    "payload-kv: read is open to any signed-in user, Payload's default (closeDefaultAccess)",
  ]);
});

it("leaves an absent read rule on an application collection alone", async () => {
  const config = configOf({
    collections: [{ access: closed, disableBulkEdit: true, slug: "posts" }],
  });

  expect(await findHardeningProblems({ config })).toEqual([]);
});

it("counts an explicit allow on a Payload-added collection as open to a signed-in user", async () => {
  const config = configOf({
    collections: [
      {
        access: { ...closed, read: () => true },
        disableBulkEdit: true,
        slug: "payload-kv",
      },
    ],
  });

  expect(await findHardeningProblems({ config })).toEqual([
    "payload-kv: read is open to any signed-in user, Payload's default (closeDefaultAccess)",
  ]);
});
