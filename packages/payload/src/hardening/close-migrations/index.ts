/**
 * States access on `payload-migrations`, which Payload adds with its
 * `Boolean(user)` default on every operation. Nobody needs it over the
 * API: the migrator writes through the local API, which overrides access.
 */

import type { SanitizedConfig } from "payload";

import { findPayloadCollection } from "../find-payload-collection";
import { nobody } from "../nobody";

export const MIGRATIONS_SLUG = "payload-migrations";

export const closeMigrations = ({
  config,
}: {
  config: SanitizedConfig;
}): SanitizedConfig => {
  const migrations = findPayloadCollection({ config, slug: MIGRATIONS_SLUG });

  migrations.access.create = nobody;
  migrations.access.read = nobody;
  migrations.access.update = nobody;
  migrations.access.delete = nobody;

  return config;
};
