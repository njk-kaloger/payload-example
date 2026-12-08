import { describe, expect, it, vi } from "vitest";

import { parentPathHooks } from "./parent-path";

type Doc = { id: number; slug: string; parent: number | null };

/** A request whose `findByID` reads from a fixed tree. */
const treeRequest = (docs: Doc[]) =>
  ({
    payload: {
      findByID: vi.fn(async ({ id }: { id: number }) =>
        docs.find((doc) => doc.id === id),
      ),
    },
  }) as never;

const { setPath } = parentPathHooks({
  collection: "pages" as never,
  reservedRoots: ["admin", "next"],
});

const run = (
  data: Record<string, unknown>,
  docs: Doc[] = [],
  originalDoc?: Record<string, unknown>,
) =>
  setPath({
    data,
    originalDoc,
    req: treeRequest(docs),
  } as never);

describe("parentPathHooks", () => {
  it("joins the ancestors' slugs to the document's own", async () => {
    const tree = [
      { id: 1, slug: "about", parent: null },
      { id: 2, slug: "team", parent: 1 },
    ];
    await expect(run({ slug: "leaders", parent: 2 }, tree)).resolves.toEqual({
      slug: "leaders",
      parent: 2,
      path: "about/team/leaders",
    });
  });

  it("refuses a reserved address at the top level, whatever its case", async () => {
    await expect(run({ slug: "Next", parent: null })).rejects.toThrow(
      /address the site uses for itself/,
    );
  });

  it("allows a reserved word below a parent", async () => {
    const tree = [{ id: 1, slug: "about", parent: null }];
    await expect(run({ slug: "next", parent: 1 }, tree)).resolves.toMatchObject(
      { path: "about/next" },
    );
  });

  it("refuses a document as its own ancestor", async () => {
    const tree = [
      { id: 1, slug: "a", parent: 2 },
      { id: 2, slug: "b", parent: 1 },
    ];
    await expect(
      run({ slug: "a", parent: 2 }, tree, { id: 1, slug: "a" }),
    ).rejects.toThrow(/own parent or ancestor/);
  });
});
