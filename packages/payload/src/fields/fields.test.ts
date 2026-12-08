import { describe, expect, it } from "vitest";

import { readPublished } from "../access";
import { trackAuthorship } from "./authorship";
import { perCollection } from "./db-name";
import { validateAnchor } from "./link";

describe("perCollection", () => {
  const name = perCollection("text") as (args: never) => string;
  it("names a block's table after the collection holding it", () => {
    expect(name({ tableName: "pages" } as never)).toBe("pages_text");
    expect(name({ tableName: "articles" } as never)).toBe("articles_text");
  });
  it("names the version table from the collection too", () => {
    expect(name({ tableName: "_pages_v" } as never)).toBe("pages_text");
  });
});

describe("trackAuthorship", () => {
  const as = (id: number | null) =>
    ({ user: id === null ? null : { id } }) as never;

  it("stamps both on a first signed-in write", () => {
    expect(trackAuthorship({ data: {}, req: as(1) })).toEqual({
      createdBy: 1,
      updatedBy: 1,
    });
  });

  it("keeps the creator when someone else saves", () => {
    expect(
      trackAuthorship({
        data: {},
        originalDoc: { createdBy: { id: 1 } },
        req: as(2),
      }),
    ).toEqual({ createdBy: 1, updatedBy: 2 });
  });

  it("writes nothing without a user, as a script's write has none", () => {
    const data = { title: "x" };
    expect(trackAuthorship({ data, req: as(null) })).toBe(data);
  });
});

describe("readPublished", () => {
  it("lets a signed-in user read drafts and anyone else only published", () => {
    expect(readPublished({ req: { user: { id: 1 } } } as never)).toBe(true);
    expect(readPublished({ req: { user: null } } as never)).toEqual({
      _status: { equals: "published" },
    });
  });
});

describe("validateAnchor", () => {
  it("requires an anchor only for an in-page link", () => {
    expect(validateAnchor("", { siblingData: { linkType: "anchor" } })).toBe(
      "An in-page link needs an anchor to jump to.",
    );
    expect(validateAnchor("top", { siblingData: { linkType: "anchor" } })).toBe(
      true,
    );
    expect(validateAnchor("", { siblingData: { linkType: "internal" } })).toBe(
      true,
    );
  });
});

describe("withSeoTab", () => {
  it("puts the fields in a Content tab beside Search and sharing, and keeps sidebar fields top-level", async () => {
    const { withSeoTab } = await import("./seo");
    const fields = withSeoTab([
      { name: "title", type: "text" },
      { name: "path", type: "text", admin: { position: "sidebar" } },
    ]);
    expect(fields).toHaveLength(2);
    const [tabs, path] = fields;
    expect(path).toMatchObject({ name: "path" });
    expect(tabs.type).toBe("tabs");
    if (tabs.type !== "tabs") return;
    expect(tabs.tabs.map((tab) => tab.label)).toEqual([
      "Content",
      "Search and sharing",
    ]);
    // Unnamed tabs: the data keeps its shape, `seo` stays a top-level group.
    expect(tabs.tabs.every((tab) => !("name" in tab))).toBe(true);
    const seo = tabs.tabs[1].fields.find(
      (field) => "name" in field && field.name === "seo",
    );
    expect(seo).toMatchObject({ type: "group" });
    expect(
      (seo as { admin?: { position?: string } }).admin?.position,
    ).toBeUndefined();
  });
});
