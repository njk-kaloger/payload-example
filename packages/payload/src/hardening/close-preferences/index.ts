/**
 * States `create` and `update` on `payload-preferences`, which Payload adds after
 * our collections are sanitised with only `read` and `delete` stated.
 * Unstated, any signed-in user could overwrite everybody's saved columns.
 *
 * The rule is Payload's own read rule. On `update` it confines the write to your
 * own rows. On `create` Payload treats any constraint as allowed, and the `user`
 * field's own hook is what makes the new row yours.
 */

import type { Access, SanitizedConfig, Where } from "payload";

import { findPayloadCollection } from "../find-payload-collection";

export const PREFERENCES_SLUG = "payload-preferences";

/** Your own rows and nobody else's, as a constraint rather than a boolean. */
export const ownPreferencesOnly: Access = ({ req }) => {
  if (!req.user) return false;

  const mine: Where[] = [
    { "user.value": { equals: req.user.id } },
    { "user.relationTo": { equals: req.user.collection } },
  ];

  return { and: mine };
};

export const closePreferences = ({
  config,
}: {
  config: SanitizedConfig;
}): SanitizedConfig => {
  const preferences = findPayloadCollection({ config, slug: PREFERENCES_SLUG });

  preferences.access.create = ownPreferencesOnly;
  preferences.access.update = ownPreferencesOnly;

  return config;
};
