import { describe, expect, it } from "vitest";

import { previewAdmin, storedPath } from "./admin-config";
import { previewUrl } from "./paths";

describe("previewUrl", () => {
  it("previews a stored path through the preview route", () => {
    expect(previewUrl("about/team")).toBe("/next/preview?path=%2Fabout%2Fteam");
    expect(previewUrl("/about/team")).toBe(
      "/next/preview?path=%2Fabout%2Fteam",
    );
  });

  it("previews the home page from an empty path", () => {
    expect(previewUrl("")).toBe("/next/preview?path=%2F");
  });

  it("hides the preview for a document with no path", () => {
    expect(previewUrl(null)).toBeNull();
    expect(previewUrl(undefined)).toBeNull();
  });
});

describe("previewAdmin", () => {
  const admin = previewAdmin({ path: storedPath });
  const req = {} as never;

  it("gives live preview and the Preview button the same address", async () => {
    const data = { path: "about-us" };
    const url = admin.livePreview.url;
    expect(
      typeof url === "function" && (await url({ data, req } as never)),
    ).toBe("/next/preview?path=%2Fabout-us");
    expect(await admin.preview(data, { req } as never)).toBe(
      "/next/preview?path=%2Fabout-us",
    );
  });

  it("has no address before the document has a path", async () => {
    expect(await admin.preview({}, { req } as never)).toBeNull();
  });
});

describe("previewLinkField", () => {
  it("passes the suffix and words to the admin button, and keeps out of list columns", async () => {
    const { previewLinkField } = await import("../fields");
    const field = previewLinkField({
      label: "Preview thank-you page",
      suffix: "thank-you",
    });
    expect(field.type).toBe("ui");
    expect(field.admin?.disableListColumn).toBe(true);
    expect(field.admin?.components?.Field).toEqual({
      path: "@repo/payload/admin/preview-link#PreviewLink",
      clientProps: {
        label: "Preview thank-you page",
        suffix: "thank-you",
        pathField: undefined,
        unsavedNote: undefined,
      },
    });
  });
});
