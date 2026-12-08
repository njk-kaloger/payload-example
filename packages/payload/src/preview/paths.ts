/*
 * Where draft mode is entered and left. Both routes sit under `/next/`, a first segment the
 * host must keep out of its own content (`parentPathHooks`' `reservedRoots`), so no page or
 * redirect can claim them.
 *
 * No runtime imports: the admin's client bundle and the routes both read these.
 */

/** Turns draft mode on for a signed-in browser and redirects to `?path=`. */
export const PREVIEW_ROUTE = "/next/preview";

/** Turns draft mode off. */
export const EXIT_PREVIEW_ROUTE = "/next/exit-preview";

/**
 * The address that previews `path`, relative so the admin's own origin serves it — the
 * admin and the site are one Next app. Takes a stored path with or without its leading slash
 * (`about/team` or `/about/team`); `null` for a document with no path yet,
 * which hides the preview.
 */
export const previewUrl = (path: null | string | undefined): null | string => {
  if (path === null || path === undefined) return null;
  const address = `/${path.replace(/^\/+/, "")}`;
  return `${PREVIEW_ROUTE}?${new URLSearchParams({ path: address }).toString()}`;
};
