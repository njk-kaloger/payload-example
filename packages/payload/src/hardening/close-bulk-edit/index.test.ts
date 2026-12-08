import type { SanitizedConfig } from "payload";
import { expect, it } from "vitest";

import { closeBulkEdit } from "./index";

it("turns bulk edit off on every collection, including those a plugin or Payload adds", () => {
  const config = {
    collections: [
      { slug: "pages" },
      { slug: "redirects" },
      { slug: "payload-preferences" },
    ],
  };

  const closed = closeBulkEdit({
    config: config as unknown as SanitizedConfig,
  });

  expect(closed).toBe(config);
  expect(
    closed.collections.map(({ slug, disableBulkEdit }) => [
      slug,
      disableBulkEdit,
    ]),
  ).toEqual([
    ["pages", true],
    ["redirects", true],
    ["payload-preferences", true],
  ]);
});
