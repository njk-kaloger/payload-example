import type { DBIdentifierName } from "payload";

/*
 * A block's short table name, scoped to the collection or global it sits in.
 *
 * A block's `dbName` given as a string names ONE table, and Payload reuses it for every
 * collection that offers the block — with its foreign key pointing at whichever collection
 * was built first. So a block on an article was saved against the page with the same id, and
 * article 6 rendered page 6's blocks. As a function, `dbName` is called with
 * the parent table, so each collection gets its own table: `pages_text`, `articles_text`,
 * and `_pages_text_v` for versions (the `_…_v` is added back by Payload).
 *
 * The short name is still the point: Payload's default, `{collection}_blocks_{slug}`, puts
 * nested identifiers past Postgres' 63 characters.
 */
export function perCollection(short: string): DBIdentifierName {
  return ({ tableName }) =>
    `${(tableName ?? "").replace(/^_+/, "").replace(/_v$/, "")}_${short}`;
}
