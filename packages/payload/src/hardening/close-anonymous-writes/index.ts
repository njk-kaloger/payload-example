import type { Access, SanitizedConfig } from "payload";

const WRITES = ["create", "update", "delete"] as const;

const signedInOnly =
  ({ rule }: { rule: Access | undefined }): Access =>
  (args) =>
    args.req.user && rule ? rule(args) : false;

/**
 * Refuses create, update and delete to anonymous requests on every collection,
 * and update on every global, whatever their own rules say, so a public read
 * rule put on a write cannot open it.
 * The Local API's `overrideAccess` still bypasses it, as for any rule.
 */
export const closeAnonymousWrites = ({
  config,
}: {
  config: SanitizedConfig;
}): SanitizedConfig => {
  for (const collection of config.collections) {
    for (const operation of WRITES) {
      collection.access[operation] = signedInOnly({
        rule: collection.access[operation],
      });
    }
  }
  for (const global of config.globals) {
    global.access.update = signedInOnly({ rule: global.access.update });
  }

  return config;
};
