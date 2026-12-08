import type { Field, FieldHook } from "payload";

/*
 * A field the server fills on read and never stores: what a block shows that lives somewhere
 * else (a global, another collection's records), handed to the render tier so code that
 * renders blocks never has to import Payload. `read` is an `afterRead` field hook; it gets
 * `req`, so it can query, and should do nothing when `req.query.depth` is 0.
 *
 * ## Why it is a real column, always null, and not `virtual: true`
 *
 * A virtual field was tried first, and it breaks Payload's Postgres adapter as soon as the block
 * is offered in more than one place in a collection — `content` and `relatedContent`, or a
 * block inside a tab. Payload reuses a block's table for its second placement only if every
 * field has a column there (`validateExistingBlockIsIdentical`), and a virtual field never has
 * one. So the second placement gets a counter-suffixed table (`articles_promo_2`), and
 * the counter is written onto the block's config object (`setInternalBlockIndex`), which every
 * collection and every placement share: the last placement walked sets it for all of them, and
 * reads and writes everywhere resolve their table from it. Measured on a real schema: a block
 * in an article's related content was written to `_2`, never written to the version table, and
 * never read back. Nesting the blocks in tabs moved the counter again and
 * lost the top-level placements too.
 *
 * A stored column passes that check, so every placement shares the one table, told apart by
 * `_path` as every other block's are, and the counter never runs. The cost is one `jsonb`
 * column per table that is always null: `beforeChange` writes null whatever arrives, so a
 * snapshot of the derived value is never saved and cannot go stale.
 */
export function derivedJsonField(name: string, read: FieldHook): Field {
  return {
    name,
    type: "json",
    admin: { hidden: true },
    hooks: {
      beforeChange: [() => null],
      afterRead: [read],
    },
  };
}
