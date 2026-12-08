/**
 * Payload's open defaults, closed.
 * `disableDocumentLocking` goes in `plugins`, `hardenBuiltConfig` on the built config, and
 * `findHardeningProblems` in a check of it. See the package README.
 */

export { JOBS_SLUG } from "./close-jobs";
export { MIGRATIONS_SLUG } from "./close-migrations";
export { PREFERENCES_SLUG } from "./close-preferences";
export {
  disableDocumentLocking,
  LOCKED_DOCUMENTS_SLUG,
} from "./disable-document-locking";
export { findHardeningProblems } from "./find-hardening-problems";
export { findPayloadCollection } from "./find-payload-collection";
export { hardenBuiltConfig } from "./harden-built-config";
export { bindQueries, type Query, queryAsUser } from "./query";
