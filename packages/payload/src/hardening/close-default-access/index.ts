import type { SanitizedConfig } from "payload";

import { closeJobs } from "../close-jobs";
import { closeMigrations } from "../close-migrations";
import { closePreferences } from "../close-preferences";

/**
 * States access on every collection Payload adds to the built config itself, which
 * would otherwise default to any signed-in user. Payload adds no locks
 * collection: document locking is off (`disableDocumentLocking`).
 */
export const closeDefaultAccess = ({
  config,
}: {
  config: SanitizedConfig;
}): SanitizedConfig =>
  closeJobs({
    config: closeMigrations({ config: closePreferences({ config }) }),
  });
