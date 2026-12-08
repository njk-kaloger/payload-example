import { bindQueries, type Query, queryAsUser } from "@repo/payload/hardening";
import { draftMode, headers } from "next/headers";
import { cache } from "react";

/*
 * Every frontend read goes through `@repo/payload/hardening`'s query wrappers, so none can
 * forget `overrideAccess: false`:
 *
 * - An ordinary visit reads as nobody (`queryAsPublic`). The Pages collection's
 *   `readPublished` access then returns published pages only.
 * - Draft mode with a signed-in editor reads as that editor (`queryAsUser`), drafts included.
 *   A draft-mode cookie with no session behind it falls back to the published site.
 *
 * `headers()` is read only once draft mode is on, so ordinary requests stay cacheable.
 */
export const { queryAsPublic, signedInRequest } = bindQueries({
  loadConfig: () => import("@payload-config"),
});

/** This request's editor's reads in draft mode, otherwise `null`. Once per render. */
export const getDraftQuery = cache(async (): Promise<Query | null> => {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;
  const { req } = await signedInRequest({ headers: await headers() });
  return req ? queryAsUser({ req }) : null;
});

export const isPreviewing = async (): Promise<boolean> =>
  (await getDraftQuery()) !== null;

/** The page stored at `path` (no leading slash), as this request may see it. */
export async function findPageByPath(path: string) {
  const draft = await getDraftQuery();
  const query = draft ?? (await queryAsPublic());
  const { docs } = await query.find({
    collection: "pages",
    where: { path: { equals: path } },
    draft: draft !== null,
    limit: 1,
    depth: 1,
  });
  return docs[0] ?? null;
}

/** Published top-level pages, for the home page's cards. */
export async function findTopLevelPages() {
  const query = await queryAsPublic();
  const { docs } = await query.find({
    collection: "pages",
    where: { parent: { exists: false } },
    sort: "title",
    limit: 24,
    // 1, for each card's picture.
    depth: 1,
  });
  return docs;
}

/** Every published path, for `generateStaticParams`. */
export async function allPagePaths(): Promise<string[]> {
  const query = await queryAsPublic();
  const { docs } = await query.find({
    collection: "pages",
    limit: 0,
    pagination: false,
    depth: 0,
    select: { path: true },
  });
  return docs.flatMap((doc) => (doc.path ? [doc.path] : []));
}

/** The site settings global with its pictures populated. Once per render. */
export const getSiteSettings = cache(async () => {
  const query = await queryAsPublic();
  return query.findGlobal({ slug: "site-settings", depth: 1 });
});
