import type { Plugin, SanitizedConfig } from "payload";

/**
 * Document locking is off on every collection and global, so concurrent edits are last save wins.
 *
 * Payload's form-state action created a lock on any document id it was given,
 * without asking whether the caller could read the document, and a lock answered
 * every other user's save with 423. A user could so block saves on a document they cannot
 * read, and leave a lock row naming it.
 *
 * Set before Payload builds the config, the documented `lockDocuments: false`,
 * so Payload never registers `payload-locked-documents`: there is no lock route,
 * the form-state action returns before writing one, and update and delete never
 * look for one (Payload 3.90.2, `getLockedDocumentsCollection`,
 * `handleFormStateLocking`, `checkDocumentLockStatus`).
 */
export const LOCKED_DOCUMENTS_SLUG = "payload-locked-documents";

/**
 * Turns locking off on every collection and global the config holds once every
 * other plugin has run, so one added later, by hand or by a plugin, cannot miss
 * it. `order` runs it last whatever the plugin list says.
 */
export const disableDocumentLocking: Plugin = Object.assign(
  (config: Parameters<Plugin>[0]) => ({
    ...config,
    collections: config.collections?.map((collection) => ({
      ...collection,
      lockDocuments: false as const,
    })),
    globals: config.globals?.map((global) => ({
      ...global,
      lockDocuments: false as const,
    })),
  }),
  { order: Number.MAX_SAFE_INTEGER },
);

/**
 * Refuses a built config that registered the locks collection anyway. Payload
 * adds some collections and globals itself while building, after every plugin
 * has run, and one of those left lockable (the folders collection, the jobs
 * stats global) would bring locking back with a `CREATE TABLE` in the next
 * migration. Better that the server does not start.
 */
export const refuseDocumentLocks = ({
  config,
}: {
  config: SanitizedConfig;
}): SanitizedConfig => {
  // Widened to string: the generated types know no such slug, which is the point.
  const slugs: string[] = config.collections.map(({ slug }) => slug);

  if (slugs.includes(LOCKED_DOCUMENTS_SLUG)) {
    throw new Error(
      `Payload registered "${LOCKED_DOCUMENTS_SLUG}", so document locking is back on: a ` +
        "collection or global Payload adds while building is lockable. Set its `lockDocuments` " +
        "to false (@repo/payload/hardening).",
    );
  }

  return config;
};
