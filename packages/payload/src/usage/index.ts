import type {
  CollectionSlug,
  Endpoint,
  GlobalSlug,
  PayloadRequest,
  Where,
} from "payload";

import {
  type UsagePlace,
  type UsageResponse,
  WHERE_USED_ENDPOINT,
} from "./types";

export {
  adminPathOf,
  countUses,
  type UsagePlace,
  type UsageResponse,
  WHERE_USED_ENDPOINT,
} from "./types";

/*
 * Where a shared record is used: every record and global whose blocks point at it. A shared
 * record (a form, a table, a disclaimer) is placed by reference, so one save changes all of them.
 * Two admin components read the answer from `GET /api/{collection}/:id/where-used`: the
 * `whereUsedField` list in the record's sidebar, which links to each place in the admin, and the
 * `sharedSaveButton` confirmation before a save that changes more than one block.
 *
 * The host says where blocks can go (`UsageSources`, once) and, per shared collection, which
 * blocks show a record (a `UsageFinder`, usually `byReference`). Everything else is here:
 *
 * - **Only records holding a candidate block type are read**, through an `or` of `blockType`
 *   equals on each blocks field (an `in` over `blockType` matches wrongly in Payload 3.94), and
 *   the blocks are then walked in code. Payload cannot be asked for a field two blocks deep
 *   (`content.tabs.content.form` builds broken SQL), so a container's blocks are walked rather
 *   than queried.
 * - **Each place is read at its newest version**, draft or published, and one found only in a
 *   draft is marked, since the public site does not show it there yet.
 * - **One entry per record**, its placements as the detail and their count as `uses`.
 * - **Signed-in users only**; anyone else gets a 401. The reads skip access control, so an editor
 *   sees every place, including ones their own access would hide.
 */

type Block = { blockType?: unknown; [key: string]: unknown };

/** A blocks field to search, with the words added to a placement found in it. */
export type UsageField = string | { name: string; label: string };

export type UsageSources = {
  /** Collections whose blocks fields can place a shared record. */
  collections: {
    slug: CollectionSlug;
    /** What a record is called: "Page", so a place reads "Page: Contact us". */
    label: string;
    fields: UsageField[];
    /** Whether the collection has drafts. Without, every place is published. */
    drafts?: boolean;
  }[];
  /** Globals whose blocks fields can place one. */
  globals?: {
    slug: GlobalSlug;
    title: string;
    fields: UsageField[];
    drafts?: boolean;
  }[];
  /**
   * Blocks that hold other blocks, walked for placements inside: a tab block's `tabs` rows each
   * holding a `content` blocks field. `noun` and `rowTitle` name the row in the detail:
   * "Table block in the tab “Pricing”".
   */
  containers?: {
    blockType: string;
    rows: string;
    blocks: string;
    noun: string;
    rowTitle?: string;
  }[];
};

/** Which blocks show one shared record. */
export type UsageFinder = {
  /** The block types that can show it, to narrow the query. Empty when nothing can. */
  blockTypes: readonly string[];
  /** Names a block that shows it, as "Table block"; `null` for one that does not. */
  match: (block: Block) => null | string;
};

const idOf = (value: unknown) =>
  value && typeof value === "object" && "id" in value
    ? String((value as { id: unknown }).id)
    : value === null || value === undefined
      ? null
      : String(value);

const blocksIn = (value: unknown): Block[] =>
  Array.isArray(value) ? (value as Block[]) : [];

const fieldName = (field: UsageField) =>
  typeof field === "string" ? field : field.name;

/**
 * The usual finder: blocks of these types show the record when `field` holds its id, alone or
 * among several (a `hasMany` relationship).
 */
export function byReference(
  id: number | string,
  references: { blockType: string; field: string; label: string }[],
): UsageFinder {
  const wanted = String(id);
  return {
    blockTypes: references.map((reference) => reference.blockType),
    match: (block) =>
      references.find((reference) => {
        if (block.blockType !== reference.blockType) return false;
        const value = block[reference.field];
        const ids = (Array.isArray(value) ? value : [value]).map(idOf);
        return ids.includes(wanted);
      })?.label ?? null,
  };
}

function placementsIn(
  blocks: Block[],
  finder: UsageFinder,
  containers: NonNullable<UsageSources["containers"]>,
): string[] {
  const found: string[] = [];
  for (const block of blocks) {
    const label = finder.match(block);
    if (label) {
      found.push(label);
      continue;
    }
    const container = containers.find((c) => c.blockType === block.blockType);
    if (!container) continue;
    for (const row of blocksIn(block[container.rows])) {
      const title = container.rowTitle ? row[container.rowTitle] : null;
      for (const what of placementsIn(
        blocksIn(row[container.blocks]),
        finder,
        containers,
      )) {
        found.push(
          typeof title === "string" && title
            ? `${what} in the ${container.noun} “${title}”`
            : `${what} in a ${container.noun}`,
        );
      }
    }
  }
  return found;
}

function placementsOn(
  doc: Record<string, unknown> | null | undefined,
  fields: UsageField[],
  finder: UsageFinder,
  containers: NonNullable<UsageSources["containers"]>,
): string[] {
  if (!doc) return [];
  return fields.flatMap((field) => {
    const found = placementsIn(
      blocksIn(doc[fieldName(field)]),
      finder,
      containers,
    );
    return typeof field === "string"
      ? found
      : found.map((what) => `${what}, in ${field.label}`);
  });
}

/** Every place whose blocks show the record the finder describes. */
export async function findUsage(
  req: PayloadRequest,
  sources: UsageSources,
  finder: UsageFinder,
): Promise<UsagePlace[]> {
  if (finder.blockTypes.length === 0) return [];
  const containers = sources.containers ?? [];
  const types = [...finder.blockTypes, ...containers.map((c) => c.blockType)];

  const fromCollections = await Promise.all(
    sources.collections.map(async (source) => {
      const where: Where = {
        or: source.fields.flatMap((field) =>
          types.map((type) => ({
            [`${fieldName(field)}.blockType`]: { equals: type },
          })),
        ),
      };
      const read = (draft: boolean) =>
        req.payload.find({
          collection: source.slug,
          where: draft
            ? where
            : { and: [where, { _status: { equals: "published" } }] },
          draft,
          depth: 0,
          pagination: false,
          overrideAccess: true,
          req,
        });
      const [newest, published] = await Promise.all([
        read(Boolean(source.drafts)),
        source.drafts ? read(false) : null,
      ]);
      const live = published
        ? new Set(
            (published.docs as unknown as Record<string, unknown>[])
              .filter(
                (doc) =>
                  placementsOn(doc, source.fields, finder, containers).length >
                  0,
              )
              .map((doc) => String(doc.id)),
          )
        : null;
      const useAsTitle =
        req.payload.collections[source.slug]?.config.admin?.useAsTitle ?? "id";

      return (newest.docs as unknown as Record<string, unknown>[]).flatMap(
        (doc): UsagePlace[] => {
          const found = placementsOn(doc, source.fields, finder, containers);
          if (found.length === 0) return [];
          const id = doc.id as number | string;
          return [
            {
              title: `${source.label}: ${String(doc[useAsTitle] ?? id)}`,
              kind: "collection",
              slug: source.slug,
              id,
              detail: found.join(" · "),
              draft: live ? !live.has(String(id)) : false,
              uses: found.length,
            },
          ];
        },
      );
    }),
  );

  const fromGlobals = await Promise.all(
    (sources.globals ?? []).map(async (source): Promise<UsagePlace[]> => {
      const read = (draft: boolean) =>
        req.payload.findGlobal({
          slug: source.slug,
          draft,
          depth: 0,
          overrideAccess: true,
          req,
        }) as Promise<unknown> as Promise<Record<string, unknown>>;
      const [newest, published] = await Promise.all([
        read(Boolean(source.drafts)),
        source.drafts ? read(false) : null,
      ]);
      const found = placementsOn(newest, source.fields, finder, containers);
      if (found.length === 0) return [];
      const live =
        !published ||
        (published._status !== "draft" &&
          placementsOn(published, source.fields, finder, containers).length >
            0);
      return [
        {
          title: source.title,
          kind: "global",
          slug: source.slug,
          detail: found.join(" · "),
          draft: !live,
          uses: found.length,
        },
      ];
    }),
  );

  return [...fromGlobals.flat(), ...fromCollections.flat()];
}

/** Shows no record: for a collection placed only outside blocks (see `extra`). */
export const NO_BLOCKS: UsageFinder = { blockTypes: [], match: () => null };

/**
 * The endpoint for one shared collection, `GET /api/{collection}/:id/where-used`. `find` says
 * which blocks show the record with that id; it may read other documents first (a product is
 * shown by the comparisons that contain it). `extra` adds places that show it outside blocks,
 * such as a navigation global's own fields placing a menu; they are listed first.
 */
export function whereUsedEndpoint({
  sources,
  find,
  extra,
}: {
  sources: UsageSources;
  find: (req: PayloadRequest, id: string) => Promise<UsageFinder> | UsageFinder;
  extra?: (req: PayloadRequest, id: string) => Promise<UsagePlace[]>;
}): Endpoint {
  return {
    path: `/:id/${WHERE_USED_ENDPOINT}`,
    method: "get",
    handler: async (req) => {
      if (!req.user) {
        return Response.json({ error: "Sign in first." }, { status: 401 });
      }
      const id = req.routeParams?.id;
      if (typeof id !== "string" && typeof id !== "number") {
        return Response.json({ error: "No id." }, { status: 400 });
      }
      try {
        const finder = await find(req, String(id));
        const [outside, inBlocks] = await Promise.all([
          extra ? extra(req, String(id)) : [],
          findUsage(req, sources, finder),
        ]);
        const places = [...outside, ...inBlocks];
        return Response.json({ places } satisfies UsageResponse);
      } catch (error) {
        req.payload.logger.error({
          err: error,
          msg: "Could not list where a record is used",
          id,
        });
        return Response.json({ error: "Could not look." }, { status: 500 });
      }
    },
  };
}
