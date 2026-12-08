import type {
  GeneratePreviewURL,
  LivePreviewConfig,
  PayloadRequest,
} from "payload";

import { PREVIEW_BREAKPOINTS } from "./breakpoints";
import { previewUrl } from "./paths";

/*
 * A collection's or global's `admin.livePreview` and `admin.preview`, from one function
 * giving the path a document is seen at. Spread into `admin`:
 *
 *     admin: { ...previewAdmin({ path: ({ data }) => data.path }) }
 *
 * - **Live preview** (the split view) is built from the form's data, so a draft's changed
 *   address previews at its new path once saved.
 * - **The Preview button** opens the same address in a new tab.
 *
 * Both go through `PREVIEW_ROUTE`, which turns draft mode on for whoever is signed in and
 * redirects. The frontend then reads the draft and re-renders on each save
 * (`LivePreviewListener`): refresh on save, not as-you-type, so every template can stay a
 * Server Component.
 */

/** The path a document is seen at, without the preview route; `null` when it has none. */
export type PathOf = (args: {
  data: Record<string, unknown>;
  req: PayloadRequest;
}) => null | Promise<null | string | undefined> | string | undefined;

export function previewAdmin({
  path,
  breakpoints = PREVIEW_BREAKPOINTS,
}: {
  path: PathOf;
  breakpoints?: LivePreviewConfig["breakpoints"];
}): { livePreview: LivePreviewConfig; preview: GeneratePreviewURL } {
  return {
    livePreview: {
      breakpoints,
      url: async ({ data, req }) => previewUrl(await path({ data, req })),
    },
    preview: async (doc, { req }) => previewUrl(await path({ data: doc, req })),
  };
}

/** The common case: a document's own stored `path` field. */
export const storedPath: PathOf = ({ data }) =>
  typeof data.path === "string" && data.path ? data.path : null;
