import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  CollectionSlug,
  PayloadRequest,
} from "payload";
import { APIError } from "payload";

/*
 * A tree of documents — pages, usually — each with a `slug` and an optional `parent`, and a
 * stored `path` that is the slugs from the root down: "about/our-team". These two
 * hooks maintain it.
 *
 * ## Why store it at all
 *
 * The alternative is storing only `slug` and rebuilding the URL by walking the parent chain at
 * query time, which means a query that recurses to some fixed depth (5 is a common choice).
 * Storing the resolved path makes routing a single indexed equality lookup and
 * `generateStaticParams` a flat select, and removes the depth limit.
 *
 * The cost is the cascade: renaming a parent has to rewrite every descendant's path. That is
 * `cascadePath` below. It is the right trade because reads vastly outnumber renames, but it is
 * a real cost and not a free win.
 *
 * ## Depth 0 everywhere
 *
 * Every internal read passes `depth: 0`, so `parent` comes back as an id rather than a
 * populated document. Without it Payload would populate each ancestor, and each of those would
 * populate *its* ancestor — turning a chain walk into an exponential fetch.
 *
 * ## Reserved first segments
 *
 * A top-level document whose slug is a route the app owns — `admin`, `api`, the draft-mode
 * routes under `next` — would be shadowed by that route and never render. `reservedRoots`
 * refuses those slugs at the root of the tree, where they would collide.
 */

type TreeDoc = {
  id: number | string;
  slug?: string | null;
  parent?: number | string | { id: number | string } | null;
};

/** `parent` is an id at depth 0 and an object if something populated it. Accept both. */
function parentIdOf(
  parent: TreeDoc["parent"] | undefined,
): number | string | null {
  if (parent === null || parent === undefined) return null;
  if (typeof parent === "object") return parent.id;
  return parent;
}

export type ParentPathOptions = {
  /** The collection the tree lives in; `parent` points into it. */
  collection: CollectionSlug;
  /** The most levels a chain may have before it is treated as a cycle. Defaults to 20. */
  maxDepth?: number;
  /** First segments a root document may not take, such as `admin` and `api`. */
  reservedRoots?: readonly string[];
  /** What a document is called in error messages. Defaults to "page". */
  noun?: string;
};

/**
 * `setPath` (a `beforeChange` hook) and `cascadePath` (an `afterChange` hook) for a tree of
 * documents with `slug`, `parent` and a read-only `path` (`pathField`).
 */
export function parentPathHooks({
  collection,
  maxDepth = 20,
  reservedRoots = [],
  noun = "page",
}: ParentPathOptions) {
  const reserved = new Set(reservedRoots.map((root) => root.toLowerCase()));

  /**
   * Walks up from `parentId`, collecting slugs, and returns the ancestor path with no
   * trailing slash. Throws rather than looping if the chain is cyclic or absurdly deep.
   */
  async function resolveAncestorPath(
    req: PayloadRequest,
    parentId: number | string | null,
    selfId: number | string | null,
  ): Promise<string> {
    const segments: string[] = [];
    let currentId = parentId;

    for (let hops = 0; currentId !== null; hops += 1) {
      if (hops >= maxDepth) {
        throw new APIError(
          `Nesting exceeded ${maxDepth} levels; this is almost certainly a cycle.`,
          400,
        );
      }

      /*
       * A document cannot be its own ancestor. Without this the loop runs until `maxDepth`
       * and then throws a confusing depth error, and — worse — a cycle created by editing
       * two documents in sequence would leave both with paths that can never resolve.
       */
      if (selfId !== null && String(currentId) === String(selfId)) {
        throw new APIError(
          `A ${noun} cannot be its own parent or ancestor — that would make its path circular.`,
          400,
        );
      }

      const ancestor = (await req.payload.findByID({
        collection,
        id: currentId,
        depth: 0,
        req,
      })) as TreeDoc;

      segments.unshift(ancestor.slug ?? "");
      currentId = parentIdOf(ancestor.parent);
    }

    return segments.join("/");
  }

  /**
   * Computes `path` from the parent chain plus this document's own slug, on every create
   * and update. `path` is read-only in the admin, so this is its only writer.
   */
  const setPath: CollectionBeforeChangeHook = async ({
    data,
    originalDoc,
    req,
  }) => {
    // A partial update (Payload sends only changed fields) may carry neither, so fall back
    // to the stored document rather than writing `undefined` into the path.
    const slug: string | undefined = data.slug ?? originalDoc?.slug;
    const parentId = parentIdOf(
      "parent" in data ? data.parent : originalDoc?.parent,
    );

    if (!slug) return data;

    if (parentId === null && reserved.has(slug.toLowerCase())) {
      throw new APIError(
        `"${slug}" is an address the site uses for itself, so a top-level ${noun} cannot have it. Choose another, or put this ${noun} under a parent.`,
        400,
      );
    }

    const ancestorPath = await resolveAncestorPath(
      req,
      parentId,
      originalDoc?.id ?? null,
    );

    return {
      ...data,
      path: ancestorPath ? `${ancestorPath}/${slug}` : slug,
    };
  };

  /**
   * When a document's path changes, every descendant's stored path is now wrong. Re-saving
   * each direct child re-runs `setPath` for it, which recurses naturally down the tree.
   */
  const cascadePath: CollectionAfterChangeHook = async ({
    doc,
    previousDoc,
    req,
  }) => {
    /*
     * The termination guard, and the only one needed. Each child update re-enters this hook
     * for that child, which is the intended recursion — it is what reaches grandchildren —
     * and it stops as soon as a path comes out unchanged or a document has no children.
     *
     * There is deliberately no re-entrancy flag. The descent cannot bounce back upward
     * because it only ever queries `parent: { equals: doc.id }`, and it cannot cycle because
     * `resolveAncestorPath` rejects a cyclic chain before any path is written. A flag here
     * would suppress the recursion that makes the cascade work.
     */
    if (doc.path === previousDoc?.path) return doc;

    const children = await req.payload.find({
      collection,
      where: { parent: { equals: doc.id } },
      depth: 0,
      pagination: false,
      req,
    });

    for (const child of children.docs as TreeDoc[]) {
      await req.payload.update({
        collection,
        id: child.id,
        // `slug` is unchanged; re-saving is what makes setPath recompute the path from this
        // document's new one. `?? undefined`: a host whose slug is required types `data.slug`
        // as `string | undefined`, and setPath falls back to the stored slug either way.
        data: { slug: child.slug ?? undefined },
        depth: 0,
        req,
      });
    }

    return doc;
  };

  return { setPath, cascadePath };
}
