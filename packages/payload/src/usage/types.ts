/*
 * What a "where is this used" endpoint answers with, for the `WhereUsed` sidebar list and the
 * `SharedSaveButton` confirmation. No imports: the admin's client bundle and the endpoint both
 * read it.
 */

/** The endpoint's path after the document id: `GET /api/{collection}/{id}/where-used`. */
export const WHERE_USED_ENDPOINT = "where-used";

/** One record or global whose blocks show the document. */
export type UsagePlace = {
  /** What the place is, as an editor knows it: "Page: Contact us". */
  title: string;
  /** Where it is edited: a collection record or a global. */
  kind: "collection" | "global";
  /** The collection's or global's slug. */
  slug: string;
  /** The record's id; absent for a global. */
  id?: number | string;
  /** Which blocks on it show the document: "Form block in the tab “Pricing”". */
  detail?: string;
  /** True when only an unpublished draft of the place shows the document. */
  draft?: boolean;
  /** How many blocks on the place show the document. 1 when absent. */
  uses?: number;
};

export type UsageResponse = { places: UsagePlace[] };

/** How many blocks show the document across every place: what one save changes. */
export function countUses(places: readonly UsagePlace[]): number {
  return places.reduce((total, place) => total + (place.uses ?? 1), 0);
}

/** The admin address a place is edited at, under the admin route (`/admin`). */
export function adminPathOf(place: UsagePlace, adminRoute: string): string {
  const base = adminRoute.replace(/\/$/, "");
  return place.kind === "global"
    ? `${base}/globals/${place.slug}`
    : `${base}/collections/${place.slug}/${place.id}`;
}
