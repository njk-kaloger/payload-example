import type { Access, SanitizedConfig } from "payload";

import { LOCKED_DOCUMENTS_SLUG } from "../disable-document-locking";

const OPERATIONS = ["create", "read", "update", "delete"] as const;
const WRITES = ["create", "update", "delete"] as const;
/** The slugs Payload itself adds to the built config. */
const PAYLOAD_ADDED = /^payload-/;

/** What a rule answers for this user, or why it could not be asked. */
const answer = async ({
  rule,
  user,
}: {
  rule: Access | undefined;
  user: unknown;
}) => {
  if (!rule) return "no rule";
  try {
    return await rule({
      req: { user, payload: {}, headers: new Headers() },
    } as never);
  } catch (error) {
    return `threw ${error instanceof Error ? error.message : String(error)}`;
  }
};

const findAnonymousWrites = async ({
  access,
  operations,
  slug,
}: {
  access: Partial<Record<(typeof WRITES)[number], Access>>;
  operations: readonly (typeof WRITES)[number][];
  slug: string;
}): Promise<string[]> => {
  const problems: string[] = [];
  for (const operation of operations) {
    const anonymous = await answer({ rule: access[operation], user: null });
    if (anonymous !== false)
      problems.push(
        `${slug}: ${operation} answers ${JSON.stringify(anonymous)} to an anonymous request (closeAnonymousWrites)`,
      );
  }
  return problems;
};

/**
 * What `hardenBuiltConfig` should have closed on a built config and did not, each naming the
 * step that closes it; empty when it holds. Each check states a step's effect, not its presence:
 * a unit test builds its config by hand, so only a check of the real one notices a deleted call.
 * Builds nothing and opens no connection.
 *
 *   - bulk edit is off on every collection;
 *   - no collection lets an anonymous request create, update or delete, and no global update;
 *   - no collection Payload adds grants a signed-in user with no role an operation outright;
 *   - no locks collection is registered.
 */
export const findHardeningProblems = async ({
  config,
}: {
  config: SanitizedConfig;
}): Promise<string[]> => {
  const problems: string[] = [];

  for (const { access, disableBulkEdit, slug } of config.collections) {
    if (!disableBulkEdit)
      problems.push(`${slug}: bulk edit is on (closeBulkEdit)`);
    problems.push(
      ...(await findAnonymousWrites({ access, operations: WRITES, slug })),
    );

    if (PAYLOAD_ADDED.test(slug))
      for (const operation of OPERATIONS) {
        const signedIn = await answer({
          rule: access[operation],
          user: { id: 0 },
        });
        if (signedIn === true || signedIn === "no rule")
          problems.push(
            `${slug}: ${operation} is open to any signed-in user, Payload's default (closeDefaultAccess)`,
          );
      }
  }

  for (const { access, slug } of config.globals ?? [])
    problems.push(
      ...(await findAnonymousWrites({ access, operations: ["update"], slug })),
    );

  // Widened to string: an application's generated types know no such slug, which is the point.
  if (
    config.collections.some(
      ({ slug }) => (slug as string) === LOCKED_DOCUMENTS_SLUG,
    )
  )
    problems.push(
      `${LOCKED_DOCUMENTS_SLUG} is registered: document locking is on (refuseDocumentLocks)`,
    );

  return problems;
};
