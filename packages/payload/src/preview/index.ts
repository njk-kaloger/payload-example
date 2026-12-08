/*
 * Live preview and the Preview button, for a collection's or global's `admin`. The draft-mode
 * routes are `@repo/payload/preview/routes`; the frontend's listener and admin bar are
 * `@repo/payload/preview/client`.
 */
export {
  type PathOf,
  previewAdmin,
  storedPath,
} from "./admin-config";
export { PREVIEW_BREAKPOINTS } from "./breakpoints";
export { EXIT_PREVIEW_ROUTE, PREVIEW_ROUTE, previewUrl } from "./paths";
