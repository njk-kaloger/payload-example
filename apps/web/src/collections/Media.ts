import { authorshipFields, trackAuthorship } from "@repo/payload/fields";
import type { CollectionConfig } from "payload";

/**
 * Uploaded pictures. Files go to `apps/web/media/` on local disk (gitignored), which is fine
 * for development. A deployment with more than one instance, or a disk that doesn't last,
 * needs a storage adapter such as S3 or Vercel Blob.
 *
 * Alt text is required: an unnamed picture is the cheapest accessibility defect to prevent.
 * Resizing uses the `sharp` passed in payload.config.ts.
 */
export const Media: CollectionConfig = {
  slug: "media",
  admin: {
    useAsTitle: "alt",
    defaultColumns: ["filename", "alt", "updatedAt"],
  },
  // Pictures appear on public pages and in their sharing cards, so anyone may read them.
  access: { read: () => true },
  hooks: { beforeChange: [trackAuthorship] },
  // History without drafts: a picture used by a published page has no unpublished state.
  versions: { maxPerDoc: 25 },
  upload: {
    mimeTypes: ["image/*"],
    imageSizes: [
      { name: "card", width: 768 },
      { name: "share", width: 1200, height: 630, position: "centre" },
    ],
  },
  fields: [
    {
      name: "alt",
      type: "text",
      label: "Alt text",
      required: true,
      admin: {
        description:
          "What the picture shows, read out to people who can't see it. For a logo, the organisation's name.",
      },
    },
    ...authorshipFields(),
  ],
};
