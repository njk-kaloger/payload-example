import type { Access } from "payload";

/*
 * Public reads see published documents only; a logged-in user sees everything.
 *
 * ## What this protects, and what it does not
 *
 * This guards the **REST and GraphQL APIs**, which are public: `access.read: () => true`
 * means anyone can `GET /api/pages`, so with drafts enabled an unpublished page would be
 * readable there even though no route renders it.
 *
 * It does **not** guard the frontend. Those queries use the local API, which defaults to
 * `overrideAccess: true` — access control is skipped entirely. So the routes filter on
 * `_status` themselves. Two mechanisms because there are two surfaces, and neither covers
 * the other.
 *
 * Returning a `where` constraint rather than `false` is deliberate: a reader gets the
 * published documents rather than an empty list or a 403.
 */
export const readPublished: Access = ({ req: { user } }) => {
  if (user) return true;
  return { _status: { equals: "published" } };
};
