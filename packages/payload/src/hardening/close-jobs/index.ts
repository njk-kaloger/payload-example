/**
 * States access on `payload-jobs`. Payload 3.90 already refuses
 * every operation here; stating it keeps that true if its default changes.
 * Jobs are queued and run through the local API, which overrides access.
 *
 * Payload adds the collection only when `jobs.enabled`: the config has tasks or workflows,
 * which scheduled publishing adds. With no jobs there is nothing to close. With jobs and no
 * collection, Payload has changed, and `findPayloadCollection` says so.
 */

import type { SanitizedConfig } from "payload";

import { findPayloadCollection } from "../find-payload-collection";
import { nobody } from "../nobody";

export const JOBS_SLUG = "payload-jobs";

export const closeJobs = ({
  config,
}: {
  config: SanitizedConfig;
}): SanitizedConfig => {
  if (!config.jobs?.enabled) return config;

  const jobs = findPayloadCollection({ config, slug: JOBS_SLUG });

  jobs.access.create = nobody;
  jobs.access.read = nobody;
  jobs.access.update = nobody;
  jobs.access.delete = nobody;

  return config;
};
