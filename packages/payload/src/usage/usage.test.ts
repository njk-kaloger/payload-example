import type { PayloadRequest } from "payload";
import { describe, expect, it } from "vitest";

import { byReference, findUsage, type UsageSources } from ".";
import { adminPathOf, countUses } from "./types";

/*
 * The finder against a fake local API: `find` and `findGlobal` answer from fixtures, ignoring
 * the query, so these test the walking, the draft marking and the place shape. That Payload's
 * query really narrows to the candidate block types was checked against the database.
 */

type Doc = Record<string, unknown>;

function fakeRequest({
  newest,
  published,
  globals = {},
}: {
  newest: Doc[];
  published: Doc[];
  globals?: Record<string, { newest: Doc; published: Doc }>;
}) {
  return {
    payload: {
      collections: { pages: { config: { admin: { useAsTitle: "title" } } } },
      find: async ({ draft }: { draft: boolean }) => ({
        docs: draft ? newest : published,
      }),
      findGlobal: async ({ slug, draft }: { slug: string; draft: boolean }) =>
        draft ? globals[slug]?.newest : globals[slug]?.published,
    },
  } as unknown as PayloadRequest;
}

const SOURCES: UsageSources = {
  collections: [
    {
      slug: "pages" as never,
      label: "Page",
      fields: ["content", { name: "relatedContent", label: "related content" }],
      drafts: true,
    },
  ],
  globals: [
    {
      slug: "home-page" as never,
      title: "Home page",
      fields: ["content"],
      drafts: true,
    },
  ],
  containers: [
    {
      blockType: "tab_block",
      rows: "tabs",
      blocks: "content",
      noun: "tab",
      rowTitle: "title",
    },
  ],
};

const tables = (id: number) =>
  byReference(id, [
    { blockType: "table_block", field: "table", label: "Table block" },
  ]);

describe("byReference", () => {
  it("matches a block whose field holds the id, alone, populated or among several", () => {
    const finder = byReference(7, [
      { blockType: "people_block", field: "people", label: "People block" },
    ]);
    expect(finder.blockTypes).toEqual(["people_block"]);
    expect(finder.match({ blockType: "people_block", people: [3, 7] })).toBe(
      "People block",
    );
    expect(
      finder.match({ blockType: "people_block", people: [{ id: 7 }] }),
    ).toBe("People block");
    expect(finder.match({ blockType: "people_block", people: 7 })).toBe(
      "People block",
    );
    expect(finder.match({ blockType: "people_block", people: [3] })).toBe(null);
    expect(finder.match({ blockType: "text_block", people: [7] })).toBe(null);
  });
});

describe("findUsage", () => {
  it("lists each record once with its placements, walking tabs and labelled fields", async () => {
    const page = {
      id: 5,
      title: "Every block",
      content: [
        { blockType: "table_block", table: 1 },
        {
          blockType: "tab_block",
          tabs: [
            {
              title: "Pricing",
              content: [{ blockType: "table_block", table: 1 }],
            },
          ],
        },
      ],
      relatedContent: [{ blockType: "table_block", table: 1 }],
    };
    const places = await findUsage(
      fakeRequest({ newest: [page], published: [page] }),
      SOURCES,
      tables(1),
    );
    expect(places).toEqual([
      {
        title: "Page: Every block",
        kind: "collection",
        slug: "pages",
        id: 5,
        detail:
          "Table block · Table block in the tab “Pricing” · Table block, in related content",
        draft: false,
        uses: 3,
      },
    ]);
  });

  it("marks a place whose published version does not show the record", async () => {
    const draft = {
      id: 9,
      title: "New page",
      content: [{ blockType: "table_block", table: 1 }],
    };
    const places = await findUsage(
      fakeRequest({ newest: [draft], published: [{ ...draft, content: [] }] }),
      SOURCES,
      tables(1),
    );
    expect(places[0]?.draft).toBe(true);
  });

  it("finds a global, and marks one never published", async () => {
    const content = [{ blockType: "table_block", table: 1 }];
    const places = await findUsage(
      fakeRequest({
        newest: [],
        published: [],
        globals: {
          "home-page": {
            newest: { content },
            published: { _status: "draft", content },
          },
        },
      }),
      SOURCES,
      tables(1),
    );
    expect(places).toEqual([
      {
        title: "Home page",
        kind: "global",
        slug: "home-page",
        detail: "Table block",
        draft: true,
        uses: 1,
      },
    ]);
  });

  it("reads nothing when no block type can show the record", async () => {
    const req = fakeRequest({ newest: [{ id: 1 }], published: [] });
    expect(
      await findUsage(req, SOURCES, { blockTypes: [], match: () => "x" }),
    ).toEqual([]);
  });
});

describe("countUses", () => {
  it("adds each place's blocks, counting a place without a count as one", () => {
    const place = {
      title: "Page: A",
      kind: "collection" as const,
      slug: "pages",
      id: 1,
    };
    expect(countUses([])).toBe(0);
    expect(countUses([place])).toBe(1);
    expect(countUses([{ ...place, uses: 2 }, place])).toBe(3);
  });
});

describe("adminPathOf", () => {
  it("links a record to its edit view and a global to its own", () => {
    expect(
      adminPathOf(
        { title: "Page: A", kind: "collection", slug: "pages", id: 5 },
        "/admin",
      ),
    ).toBe("/admin/collections/pages/5");
    expect(
      adminPathOf(
        { title: "Home page", kind: "global", slug: "home-page" },
        "/admin/",
      ),
    ).toBe("/admin/globals/home-page");
  });
});

describe("whereUsedField and sharedSaveButton", () => {
  it("put the list in the sidebar and the confirming Save button in the edit view", async () => {
    const { sharedSaveButton, whereUsedField } = await import("../fields");
    const field = whereUsedField({ noun: "table" });
    expect(field.admin?.position).toBe("sidebar");
    expect(field.admin?.disableListColumn).toBe(true);
    expect(field.admin?.components?.Field).toEqual({
      path: "@repo/payload/admin/where-used#WhereUsed",
      clientProps: {
        label: "Where this table is used",
        description:
          "Every page showing this table, including drafts. Saving changes all of them.",
        emptyNote: "Not used anywhere yet.",
      },
    });
    expect(sharedSaveButton({ noun: "table" })).toEqual({
      path: "@repo/payload/admin/shared-save-button#SharedSaveButton",
      clientProps: { noun: "table" },
    });
  });
});
