/*
 * The entries for `/sitemap.xml`, as Next's `MetadataRoute.Sitemap` rows: every published
 * record that owns an address and has not been hidden from search engines, with the time it
 * last changed.
 *
 * - **A hidden page is left out here, not disallowed in robots.txt**, so a crawler that
 *   reaches it anyway can still read its `noindex` (see `robots.ts`).
 * - **No `changefreq` or `priority`.** Google ignores both; `lastmod` is the one it reads, and
 *   only while it is honest — so it is the record's `updatedAt`, never the build time.
 * - **A sitemap holds 50,000 addresses.** Past that, split it with Next's `generateSitemaps`.
 */

import type { CollectionSlug, Payload, Where } from "payload";

import { absoluteUrl } from "./json-ld";

export type SitemapRecord = {
  /** The stored path, no leading slash; `""` for the home page. */
  path: string | null | undefined;
  updatedAt?: string | null;
  seo?: { noIndex?: boolean | null } | null;
};

export type SitemapEntry = { url: string; lastModified?: string };

/** Records to sitemap rows: hidden and pathless records dropped, each address once. */
export function sitemapEntries(
  site: string,
  records: SitemapRecord[],
): SitemapEntry[] {
  const seen = new Set<string>();
  return records.flatMap((record) => {
    if (record.path == null || record.seo?.noIndex) return [];
    const url = absoluteUrl(site, record.path);
    if (seen.has(url)) return [];
    seen.add(url);
    return [
      { url, ...(record.updatedAt ? { lastModified: record.updatedAt } : {}) },
    ];
  });
}

/**
 * Every published record with a path in the given collections, read for what a sitemap needs.
 * `drafts` names the collections with a publish step; the others are all live. The local API
 * skips access control, so the published filter here is what keeps a draft out.
 */
export async function findSitemapRecords(
  payload: Payload,
  {
    collections,
    drafts = [],
  }: { collections: CollectionSlug[]; drafts?: CollectionSlug[] },
): Promise<SitemapRecord[]> {
  const perCollection = await Promise.all(
    collections.map(async (collection) => {
      const where: Where = drafts.includes(collection)
        ? {
            and: [
              { path: { exists: true } },
              { _status: { equals: "published" } },
            ],
          }
        : { path: { exists: true } };
      const found = await payload.find({
        collection,
        where,
        pagination: false,
        depth: 0,
        // `seo` is absent from a collection without the Search and sharing tab; selecting it
        // there is harmless.
        select: { path: true, updatedAt: true, seo: true } as never,
      });
      // A record's path is never empty (that is the home page's), so an empty one — a person
      // without a profile page — is no address at all.
      return (found.docs as unknown as SitemapRecord[]).filter(
        (doc) => doc.path,
      );
    }),
  );
  return perCollection.flat();
}
