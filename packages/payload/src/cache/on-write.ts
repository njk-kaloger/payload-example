import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  Config,
  GlobalAfterChangeHook,
  Plugin,
} from "payload";

import { type CacheClear, clearCache } from "./clear";

/*
 * Clearing the cache when content is written, as hooks, with a plugin that adds the hooks to
 * every collection and global at once.
 *
 * ## What a write clears is the host's decision
 *
 * `clears` is a pure function of the write — the document before and after — so the hook
 * never queries. An app that tags its reads (`'use cache'` with `cacheTag`, or
 * `unstable_cache`) returns the tags of what changed; an app that caches whole routes returns
 * the paths, or `EVERY_ROUTE`.
 *
 * ## A draft saved over a draft clears nothing
 *
 * Nothing published changed, and draft mode reads past the cache anyway. Publishing,
 * unpublishing, and the first draft saved over a published document all clear.
 */

/** What a write did. Payload names no operation for a global, which is always `update`. */
export type WriteOperation = "create" | "delete" | "update";

export type Write = {
  /** The collection's or global's slug. */
  slug: string;
  kind: "collection" | "global";
  operation: WriteOperation;
  doc: Record<string, unknown>;
  previousDoc?: Record<string, unknown>;
};

/** The entries a write clears. */
export type ClearsOf = (write: Write) => readonly CacheClear[];

const marked = new WeakSet<object>();

/** Registers a hook as one that clears the cache, for `findUnclearedWrites`. */
export const markCacheClearing = <H extends object>(hook: H): H => {
  marked.add(hook);
  return hook;
};

export const isCacheClearingHook = (hook: unknown): boolean =>
  typeof hook === "function" && marked.has(hook);

const isDraft = (doc: Record<string, unknown> | undefined) =>
  doc?._status === "draft";

/** `afterChange` and `afterDelete` for one collection. */
export function collectionClearingHooks({
  slug,
  clears,
}: {
  slug: string;
  clears: ClearsOf;
}): {
  afterChange: CollectionAfterChangeHook;
  afterDelete: CollectionAfterDeleteHook;
} {
  const afterChange: CollectionAfterChangeHook = ({
    doc,
    operation,
    previousDoc,
    req,
  }) => {
    if (!(isDraft(doc) && isDraft(previousDoc))) {
      clearCache({
        clears: clears({
          slug,
          kind: "collection",
          operation,
          doc,
          previousDoc,
        }),
        req,
        subject: slug,
      });
    }
    return doc;
  };
  const afterDelete: CollectionAfterDeleteHook = ({ doc, req }) => {
    clearCache({
      clears: clears({ slug, kind: "collection", operation: "delete", doc }),
      req,
      subject: slug,
    });
    return doc;
  };
  return {
    afterChange: markCacheClearing(afterChange),
    afterDelete: markCacheClearing(afterDelete),
  };
}

/** `afterChange` for one global. */
export function globalClearingHook({
  slug,
  clears,
}: {
  slug: string;
  clears: ClearsOf;
}): GlobalAfterChangeHook {
  const afterChange: GlobalAfterChangeHook = ({ doc, previousDoc, req }) => {
    if (!(isDraft(doc) && isDraft(previousDoc))) {
      clearCache({
        clears: clears({
          slug,
          kind: "global",
          operation: "update",
          doc,
          previousDoc,
        }),
        req,
        subject: slug,
      });
    }
    return doc;
  };
  return markCacheClearing(afterChange);
}

/**
 * A plugin adding the clearing hooks to every collection and global the config holds once the
 * other plugins have run, except those named in `skip` — writes no page shows, such as users
 * and form submissions. Payload's own collections (jobs, preferences, migrations) are added
 * after every plugin, so they never clear.
 */
export function clearCacheOnWrite({
  clears,
  skip = [],
}: {
  clears: ClearsOf;
  skip?: readonly string[];
}): Plugin {
  const skipped = new Set(skip);
  const plugin = (config: Config): Config => ({
    ...config,
    collections: config.collections?.map((collection) => {
      if (skipped.has(collection.slug)) return collection;
      const hooks = collectionClearingHooks({ slug: collection.slug, clears });
      return {
        ...collection,
        hooks: {
          ...collection.hooks,
          afterChange: [
            ...(collection.hooks?.afterChange ?? []),
            hooks.afterChange,
          ],
          afterDelete: [
            ...(collection.hooks?.afterDelete ?? []),
            hooks.afterDelete,
          ],
        },
      };
    }),
    globals: config.globals?.map((global) => {
      if (skipped.has(global.slug)) return global;
      return {
        ...global,
        hooks: {
          ...global.hooks,
          afterChange: [
            ...(global.hooks?.afterChange ?? []),
            globalClearingHook({ slug: global.slug, clears }),
          ],
        },
      };
    }),
  });
  // After every other plugin, so a collection a plugin adds is covered too.
  return Object.assign(plugin, { order: Number.MAX_SAFE_INTEGER - 1 });
}

/**
 * The collections and globals whose writes clear nothing, for a check of the built config:
 * empty when every one but those in `skip` (and Payload's own, `payload-*`) has a clearing
 * hook.
 */
export function findUnclearedWrites({
  config,
  skip = [],
}: {
  config: Pick<Config, "collections" | "globals">;
  skip?: readonly string[];
}): string[] {
  const skipped = new Set(skip);
  const uncleared = (hooks: readonly unknown[] | undefined) =>
    !(hooks ?? []).some(isCacheClearingHook);
  return [
    ...(config.collections ?? [])
      .filter(({ slug }) => !skipped.has(slug) && !slug.startsWith("payload-"))
      .filter(({ hooks }) => uncleared(hooks?.afterChange))
      .map(({ slug }) => `collection ${slug}`),
    ...(config.globals ?? [])
      .filter(({ slug }) => !skipped.has(slug) && !slug.startsWith("payload-"))
      .filter(({ hooks }) => uncleared(hooks?.afterChange))
      .map(({ slug }) => `global ${slug}`),
  ];
}
