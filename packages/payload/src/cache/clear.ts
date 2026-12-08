import { revalidatePath, revalidateTag } from "next/cache";
import type { Payload, PayloadRequest, RequestContext } from "payload";

/*
 * Clearing Next's cache from a Payload write: a tag or a path, because an app that does not
 * use Cache Components caches whole routes and tags none of its reads.
 *
 * A clear never throws, so a failed clear cannot fail the save that asked for it:
 *
 * - **Outside a Next request** — a seed script, a migration, a job run by Payload's own cron —
 *   Next has no cache to clear and throws "static generation store missing". That is skipped
 *   quietly (a debug line), and the route's own `revalidate` interval is what catches up.
 * - **Any other failure** is logged as an error, and the save goes on.
 *
 * Each clear is recorded on `req.context.cacheClears`, so a test can compare what a write
 * cleared against what it should have.
 */

/**
 * How stale a cleared entry may be served: `"max"` marks it stale and serves it once more
 * while it re-renders; `{ expire: 0 }` deletes it, so the next request waits for a fresh one.
 */
export type ClearProfile = Parameters<typeof revalidateTag>[1];

/** Marks a cleared entry stale: served once more while it re-renders. */
export const MARK_STALE = "max" satisfies ClearProfile;

/** Deletes a cleared entry: its next request waits for a fresh one. */
export const EXPIRE_NOW = { expire: 0 } as const satisfies ClearProfile;

/** A tag to clear (`revalidateTag`), or a path (`revalidatePath`). */
export type CacheClear =
  | { tag: string; profile?: ClearProfile }
  | { path: string; type?: "layout" | "page" };

/**
 * Every route under the root layout: `revalidatePath("/", "layout")`. Each route carries the
 * implicit `/layout` tag whatever its route group, so this reaches all of them. The right
 * clear for a site whose pages read their content several relationships deep, where almost
 * any write can change almost any page.
 */
export const EVERY_ROUTE: CacheClear = { path: "/", type: "layout" };

export type ClearOutcome = "cleared" | "failed" | "outsideRequest";

export type ClearRecord = CacheClear & { outcome: ClearOutcome };

/** What a clear needs of the request: its log, and its context to record on. */
export type ClearingRequest = Pick<PayloadRequest, "context"> & {
  payload: Pick<Payload, "logger">;
};

const CLEARS_KEY = "cacheClears";

// Next's message when there is no request to attach the clear to.
const MISSING_STORE_MESSAGE = "static generation store missing";

const isOutsideNextRequest = (error: unknown): boolean =>
  error instanceof Error && error.message.includes(MISSING_STORE_MESSAGE);

const describe = (clear: CacheClear): string =>
  "tag" in clear ? `tag ${clear.tag}` : `path ${clear.path}`;

/**
 * Appends to `req.context` as it is now: a nested Local API call on `req` replaces it with a
 * copy, so a context a hook destructured earlier may not be the one later hooks read.
 */
const record = (req: ClearingRequest, entry: ClearRecord) => {
  const records = (req.context[CLEARS_KEY] as ClearRecord[] | undefined) ?? [];
  req.context[CLEARS_KEY] = [...records, entry];
};

/** Every clear this request's writes made, in order. */
export const readCacheClears = ({
  context,
}: {
  context: RequestContext;
}): ClearRecord[] => (context[CLEARS_KEY] as ClearRecord[] | undefined) ?? [];

const attempt = (
  clear: CacheClear,
  logger: Payload["logger"],
  subject: string,
): ClearOutcome => {
  try {
    if ("tag" in clear) revalidateTag(clear.tag, clear.profile ?? MARK_STALE);
    else revalidatePath(clear.path, clear.type);
    return "cleared";
  } catch (error) {
    if (isOutsideNextRequest(error)) {
      logger.debug({
        msg: `${subject}: cache clear skipped, not in a Next request`,
        clear: describe(clear),
      });
      return "outsideRequest";
    }
    // Pino serialises an error only under the `err` key.
    logger.error({
      err: error,
      msg: `${subject}: cache clear failed`,
      clear: describe(clear),
    });
    return "failed";
  }
};

/**
 * Clears each entry in order. Once one finds no Next request there is no cache for the rest
 * either, so they are recorded as skipped without another attempt.
 */
export function clearCache({
  clears,
  req,
  subject,
}: {
  clears: readonly CacheClear[];
  req: ClearingRequest;
  subject: string;
}): void {
  let outside = false;
  for (const clear of clears) {
    const outcome: ClearOutcome = outside
      ? "outsideRequest"
      : attempt(clear, req.payload.logger, subject);
    outside = outcome === "outsideRequest";
    record(req, { ...clear, outcome });
  }
}
