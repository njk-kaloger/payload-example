/**
 * The two ways application code reads through Payload's Local API.
 *
 * The Local API skips access control unless told otherwise, so a call that
 * forgets `overrideAccess: false` fails open: drafts and closed rows, and no
 * error. Both wrappers set it, and set who is asking, after the caller's own
 * options, so neither can be overridden from the call site.
 *
 * - `queryAsUser({ req })` reads as the request's user. Their access functions
 *   run, and any plugin's constraints with them. The request travels with the
 *   call, so a hook's transaction is shared.
 * - `queryAsPublic()` reads as nobody: each collection's anonymous read access
 *   decides, so a closed collection refuses and a public one answers its
 *   published documents. It is not a bypass. It reads nothing from the request,
 *   so a `'use cache'` function can call it.
 *
 * A query that must see past access control is a system query. It is not made
 * here: it calls `req.payload` or `req.payload.db` directly, with a comment
 * saying why.
 */
import {
  createLocalReq,
  getPayload,
  type Payload,
  type PayloadRequest,
  type SanitizedConfig,
} from "payload";

interface Asking {
  overrideAccess: false;
  req: PayloadRequest | undefined;
  user: PayloadRequest["user"] | undefined;
}

/** Who is asking is the wrapper's to say, so a caller naming any of it fails to compile. */
type NotAsking = { [K in keyof Asking]?: never };

/**
 * One Local API method with who is asking bound. Passed a generic method, it
 * returns a generic one (TypeScript's higher-order inference), so a call
 * keeps Payload's typing of its collection and result.
 *
 * `asking` is spread last, so even a caller past the type (a cast, plain
 * JavaScript) never applies their own `overrideAccess`, `req` or `user`.
 */
const asked =
  <TOptions extends object, TResult>(
    method: (options: TOptions) => TResult,
    asking: Asking,
  ) =>
  (options: TOptions & NotAsking): TResult =>
    method({ ...options, ...asking });

const bind = ({ asking, payload }: { asking: Asking; payload: Payload }) => ({
  count: asked(payload.count, asking),
  find: asked(payload.find, asking),
  findByID: asked(payload.findByID, asking),
  findGlobal: asked(payload.findGlobal, asking),
  logger: payload.logger,
});

/** The Local API reads, with who is asking already decided, and the logger to report them by. */
export type Query = ReturnType<typeof bind>;

/** Reads as the request's user, under their access and every constraint a plugin adds to it. */
export const queryAsUser = ({ req }: { req: PayloadRequest }): Query =>
  bind({
    asking: { overrideAccess: false, req, user: req.user },
    payload: req.payload,
  });

/** The built config, or a promise of it, as `payload.config.ts` exports it. */
type LoadedConfig = { default: Promise<SanitizedConfig> | SanitizedConfig };

/**
 * The reads that have no request to take Payload from, bound to an application's config.
 *
 * `loadConfig` is called on each read, not when bound: the config imports the collections,
 * whose endpoints import the module binding these, and building it needs the environment.
 * Pass a dynamic import, `() => import('./payload.config')`.
 */
export const bindQueries = ({
  loadConfig,
}: {
  loadConfig: () => Promise<LoadedConfig>;
}) => {
  const loadPayload = async (): Promise<Payload> =>
    getPayload({ config: (await loadConfig()).default });

  /** Reads as an anonymous visitor, under each collection's anonymous read access. */
  const queryAsPublic = async (): Promise<Query> =>
    // No request, so Payload builds an empty one with no user.
    bind({
      asking: { overrideAccess: false, req: undefined, user: undefined },
      payload: await loadPayload(),
    });

  /**
   * A request for whoever `headers` sign in, to read through `queryAsUser`, or null for nobody.
   * Payload's `auth` resolves to an object even for nobody, so its `user` decides.
   */
  const signedInRequest = async ({
    headers,
  }: {
    headers: Headers;
  }): Promise<{ req: null | PayloadRequest }> => {
    const payload = await loadPayload();
    const { user } = await payload.auth({ headers });
    if (!user) return { req: null };
    return { req: await createLocalReq({ req: { headers }, user }, payload) };
  };

  return { queryAsPublic, signedInRequest };
};
