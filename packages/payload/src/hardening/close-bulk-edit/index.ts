import type { SanitizedConfig } from "payload";

/**
 * Turns bulk edit off on every collection, in the admin and the API. It sets
 * one value across every selected document, which is rarely what an editor wants. Applied to the built
 * config so a collection a plugin or Payload adds is covered too.
 *
 * Publishing or unpublishing several pages at once goes too: Payload's list view
 * offers Edit, Publish and Unpublish on a selection under this one flag, and all
 * three send the same bulk update, which the API then refuses with a 403. Pages
 * are published one at a time, or on schedule. Bulk delete is unaffected, and
 * server code's Local API, which overrides access, can still update in bulk.
 */
export const closeBulkEdit = ({
  config,
}: {
  config: SanitizedConfig;
}): SanitizedConfig => {
  for (const collection of config.collections)
    collection.disableBulkEdit = true;
  return config;
};
