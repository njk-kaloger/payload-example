/*
 * Tag names for an app that tags its reads (`'use cache'` with `cacheTag`, or
 * `unstable_cache`), so a read and the write that clears it name the tag the same way:
 * content is tagged by the reader, and cleared by the writer.
 */

/** A document a render shows, by collection and id. Its own write clears it. */
export const documentTag = ({
  collection,
  id,
}: {
  collection: string;
  id: number | string;
}): string => `${collection}:${id}`;

/**
 * Which documents of a collection a render lists. A write that adds or removes a member
 * clears it; a member's edit clears only the member's `documentTag`.
 */
export const collectionTag = ({ collection }: { collection: string }): string =>
  collection;

/** A global's read. */
export const globalTag = ({ slug }: { slug: string }): string =>
  `global:${slug}`;

/**
 * The most tags one cached entry may carry: Next drops any past it with only a console
 * warning (`NEXT_CACHE_TAG_MAX_ITEMS`).
 */
export const TAG_BUDGET = 128;
