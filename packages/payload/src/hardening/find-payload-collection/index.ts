import type { SanitizedConfig } from "payload";

/**
 * A collection Payload adds to the config itself, so that its access can be stated.
 * Throws if Payload stops adding it, so the code stating its access is not left dead.
 */
export const findPayloadCollection = ({
  config,
  slug,
}: {
  config: SanitizedConfig;
  slug: string;
}): SanitizedConfig["collections"][number] => {
  const collection = config.collections.find((each) => each.slug === slug);

  if (!collection) {
    throw new Error(
      `Payload no longer adds a "${slug}" collection, so this patch is dead code. ` +
        "Check whether its access is now stated upstream before deleting it.",
    );
  }

  return collection;
};
