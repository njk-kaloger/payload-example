import type { SanitizedConfig } from "payload";

import { closeAnonymousWrites } from "../close-anonymous-writes";
import { closeBulkEdit } from "../close-bulk-edit";
import { closeDefaultAccess } from "../close-default-access";
import { refuseDocumentLocks } from "../disable-document-locking";

/**
 * Closes what Payload leaves open by default, on the built config: `buildConfig(...).then((config)
 * => hardenBuiltConfig({ config }))`. Not a plugin, because Payload adds its own collections
 * after every plugin has run, and those are among what this closes.
 *
 * - no document locks are registered (`refuseDocumentLocks`; pair it with the
 *   `disableDocumentLocking` plugin, which is what turns them off);
 * - no collection Payload adds is left at its default, any signed-in user (`closeDefaultAccess`);
 * - no anonymous request creates, updates or deletes, whatever a rule says (`closeAnonymousWrites`);
 * - bulk edit is off on every collection (`closeBulkEdit`).
 *
 * `findHardeningProblems` checks a built config for each, so deleting this call fails a check.
 */
export const hardenBuiltConfig = ({
  config,
}: {
  config: SanitizedConfig;
}): SanitizedConfig =>
  closeBulkEdit({
    config: closeAnonymousWrites({
      config: closeDefaultAccess({ config: refuseDocumentLocks({ config }) }),
    }),
  });
