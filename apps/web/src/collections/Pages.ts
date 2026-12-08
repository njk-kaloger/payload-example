import { readPublished } from "@repo/payload/access";
import {
  authorshipFields,
  pathField,
  trackAuthorship,
  withSeoTab,
} from "@repo/payload/fields";
import { parentPathHooks } from "@repo/payload/hooks";
import { previewAdmin, storedPath } from "@repo/payload/preview";
import type { CollectionConfig } from "payload";

/*
 * A page: a title, a place in the page tree, an optional picture and some rich text.
 *
 * Its fields sit in two tabs, Content and *Search and sharing* (`withSeoTab`). The second
 * holds the `seo` group with previews of the Google result, the sharing card and the
 * published page's structured data. Its fallbacks (the summary, then the page image) are the
 * ones `lib/seo.ts` uses for the page's <head>, so the preview matches what is published.
 *
 * `slug` is the one segment an editor types; `path` is the full address, built from the
 * parent chain by `parentPathHooks` and never edited by hand. The catch-all route matches on
 * `path`. A top-level page may not take an address the app routes itself: the admin, its
 * API, and `next`, where the draft-mode routes sit.
 */
const { setPath, cascadePath } = parentPathHooks({
  collection: "pages",
  reservedRoots: ["admin", "api", "next"],
});

export const Pages: CollectionConfig = {
  slug: "pages",
  admin: {
    // Live preview and the Preview button, both through /next/preview.
    ...previewAdmin({ path: storedPath }),
    useAsTitle: "title",
    defaultColumns: ["title", "path", "_status", "updatedAt"],
  },
  // The REST and GraphQL APIs show drafts only to signed-in users. The site's own reads use
  // the local API, which skips access, so they filter on `_status` themselves.
  access: { read: readPublished },
  hooks: {
    beforeChange: [trackAuthorship, setPath],
    afterChange: [cascadePath],
  },
  versions: {
    // Drafts: save without publishing. No scheduled publishing: it needs a job runner.
    drafts: true,
    maxPerDoc: 25,
  },
  fields: withSeoTab(
    [
      {
        name: "title",
        type: "text",
        label: "Title",
        required: true,
        admin: {
          description: "The page's heading, and the name it has in lists.",
        },
      },
      {
        name: "summary",
        type: "textarea",
        label: "Summary",
        admin: {
          description:
            "A sentence or two shown under the title and on the home page's card.",
        },
      },
      {
        name: "image",
        type: "upload",
        relationTo: "media",
        label: "Page image",
        admin: {
          description:
            "Optional. Shown above the content and on the home page's card, and used when the page is shared unless Search and sharing sets another.",
        },
      },
      {
        name: "content",
        type: "richText",
        label: "Content",
        admin: { description: "The body of the page." },
      },
      {
        name: "slug",
        type: "text",
        label: "Slug",
        required: true,
        index: true,
        admin: {
          position: "sidebar",
          description:
            "One URL segment, lowercase and hyphenated, such as `about-us`. The full path is built from the parent chain.",
        },
      },
      {
        name: "parent",
        type: "relationship",
        relationTo: "pages",
        label: "Parent page",
        admin: {
          position: "sidebar",
          description:
            "The page above this one. Leave empty for a top-level page. Changing it rewrites this page's path and every page beneath it.",
        },
      },
      pathField(
        "Built from the parent chain. Edit the slug or parent instead.",
      ),
      ...authorshipFields(),
    ],
    {
      site: { global: "site-settings" },
      siteName: "Example",
      descriptionFrom: ["summary"],
      imageFrom: ["image"],
      descriptionFallback: "the page's summary",
      imageFallback: "the page image",
    },
  ),
};
